import express from 'express';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Review from '../models/Review.js';
import ReviewReport, { REPORT_REASONS } from '../models/ReviewReport.js';
import User from '../models/User.js';
import { products as staticProducts } from '../data/products.js';
import { protect, getJwtSecret } from '../middleware/authMiddleware.js';
import asyncHandler from '../utils/asyncHandler.js';
import { clampPagination, normalizeCategoryAliases } from '../utils/validators.js';
import { recalculateProductRating } from '../utils/reviews.js';
import { isProduction } from '../config/env.js';

const router = express.Router();

const escapeRegex = (string) =>
  string ? String(string).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '';

const isOnSale = (p) => p.oldPrice != null && Number(p.oldPrice) > Number(p.price);

const filterStaticProducts = (queryOptions) => {
  const { keyword, category, subcategory, minPrice, maxPrice, rating, sort, sale } = queryOptions;
  const { page, limit } = clampPagination(queryOptions.page, queryOptions.limit);

  const adminAdded = (global.adminProducts || []).map((p) => ({ ...p }));
  const staticMapped = staticProducts.map((p, index) => ({
    _id: p.id ? String(p.id) : (p._id ? String(p._id) : `static_id_${index}`),
    ...p,
  }));
  const combined = [...adminAdded, ...staticMapped];
  const seenMap = new Set();
  const deletedSet = global.deletedProductIds || new Set();

  let list = combined.filter((p) => {
    const id = String(p._id || p.id || '');
    if (!id || seenMap.has(id) || deletedSet.has(id)) return false;
    if (p.isActive === false) return false;
    seenMap.add(id);
    return true;
  });

  if (keyword) {
    const kw = keyword.toLowerCase().trim();
    list = list.filter((p) =>
      (p.name && p.name.toLowerCase().includes(kw)) ||
      (p.description && p.description.toLowerCase().includes(kw)) ||
      (p.category && p.category.toLowerCase().includes(kw)) ||
      (p.subcategory && p.subcategory.toLowerCase().includes(kw))
    );
  }

  const queryCat = queryOptions.category;
  const queryCatId = queryOptions.categoryId;

  if ((queryCat && queryCat !== 'All') || queryCatId) {
    const rawVal = queryCatId || queryCat;
    const catObj = (global.adminCategories || []).find(
      (c) =>
        String(c._id) === String(rawVal) ||
        (queryCat && c.name.toLowerCase() === String(queryCat).toLowerCase()) ||
        (queryCat && c.title?.toLowerCase() === String(queryCat).toLowerCase())
    );
    const catName = catObj ? catObj.name : queryCat;
    const catIdStr = catObj ? String(catObj._id) : (rawVal ? String(rawVal) : null);
    const aliases = normalizeCategoryAliases(catName).map((a) => a.toLowerCase());

    list = list.filter((p) => {
      const pCat = p.category ? String(p.category).trim().toLowerCase() : '';
      const pCatId = p.categoryId ? String(p.categoryId).trim() : '';

      if (catIdStr && (pCatId === catIdStr || pCat === catIdStr.toLowerCase())) return true;
      if (aliases.includes(pCat)) return true;
      if (catObj) {
        if (pCat === catObj.name.toLowerCase()) return true;
        if (catObj.title && pCat === catObj.title.toLowerCase()) return true;
      }
      return false;
    });
  }

  if (subcategory && subcategory !== 'All') {
    const subClean = subcategory.trim().toLowerCase();
    list = list.filter((p) => p.subcategory && p.subcategory.trim().toLowerCase() === subClean);
  }

  if (sale === 'true') {
    list = list.filter(isOnSale);
  }

  if (minPrice) list = list.filter((p) => p.price >= Number(minPrice));
  if (maxPrice) list = list.filter((p) => p.price <= Number(maxPrice));
  if (rating) list = list.filter((p) => p.rating >= Number(rating));

  if (sort === 'Price: Low to High') list.sort((a, b) => a.price - b.price);
  else if (sort === 'Price: High to Low') list.sort((a, b) => b.price - a.price);
  else if (sort === 'Best Rating') list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  else if (sort === 'Popular') list.sort((a, b) => (b.reviews || 0) - (a.reviews || 0) || (b.rating || 0) - (a.rating || 0));
  else if (sort === 'Newest') list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  const total = list.length;
  const skip = (page - 1) * limit;
  const paginated = list.slice(skip, skip + limit);

  return {
    success: true,
    products: paginated,
    page,
    pages: Math.ceil(total / limit) || 1,
    total,
    hasMore: (skip + limit) < total,
  };
};

router.get('/', asyncHandler(async (req, res) => {
  if (!global.isDbConnected) {
    return res.json(filterStaticProducts(req.query));
  }

  const { keyword, category, categoryId, subcategory, minPrice, maxPrice, rating, sort, sale } = req.query;
  const { page, limit } = clampPagination(req.query.page, req.query.limit);
  const query = { isActive: { $ne: false } };

  if (keyword) {
    const kwRegex = escapeRegex(keyword.trim());
    query.$or = [
      { name: { $regex: kwRegex, $options: 'i' } },
      { description: { $regex: kwRegex, $options: 'i' } },
      { category: { $regex: kwRegex, $options: 'i' } },
      { subcategory: { $regex: kwRegex, $options: 'i' } },
    ];
  }

  if ((category && category !== 'All') || categoryId) {
    const rawVal = categoryId || category;
    let catDoc = null;
    if (rawVal && mongoose.isValidObjectId(rawVal)) {
      catDoc = await Category.findById(rawVal);
    }
    if (!catDoc && rawVal) {
      // Look up by name/title only. Putting a category *name* (e.g. "Electronics") in an
      // _id clause makes Mongoose throw a CastError (400) and the category screen shows nothing.
      // Valid ObjectIds are already handled by findById above.
      catDoc = await Category.findOne({
        $or: [
          { name: new RegExp(`^${escapeRegex(rawVal)}$`, 'i') },
          { title: new RegExp(`^${escapeRegex(rawVal)}$`, 'i') },
        ],
      });
    }

    const catName = catDoc ? catDoc.name : category;
    const catIdStr = catDoc ? String(catDoc._id) : (rawVal && (mongoose.isValidObjectId(rawVal) || String(rawVal).startsWith('cat_')) ? String(rawVal) : null);
    const aliases = normalizeCategoryAliases(catName);

    const catOrClauses = [];
    if (aliases.length > 0) {
      catOrClauses.push({
        category: { $in: aliases.map((a) => new RegExp(`^${escapeRegex(a)}$`, 'i')) },
      });
    }
    if (catIdStr) {
      catOrClauses.push({ categoryId: catIdStr });
      catOrClauses.push({ category: catIdStr });
    }
    if (catDoc) {
      catOrClauses.push({ category: new RegExp(`^${escapeRegex(catDoc.name)}$`, 'i') });
      if (catDoc.title) {
        catOrClauses.push({ category: new RegExp(`^${escapeRegex(catDoc.title)}$`, 'i') });
      }
    }

    if (catOrClauses.length > 0) {
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: catOrClauses }];
        delete query.$or;
      } else {
        query.$or = catOrClauses;
      }
    }
  }

  if (subcategory && subcategory !== 'All') {
    query.subcategory = new RegExp(`^${escapeRegex(subcategory.trim())}$`, 'i');
  }

  if (sale === 'true') {
    query.oldPrice = { $ne: null, $gt: 0 };
    query.$expr = { $gt: ['$oldPrice', '$price'] };
  }

  if (minPrice || maxPrice) {
    query.price = {};
    if (minPrice) query.price.$gte = Number(minPrice);
    if (maxPrice) query.price.$lte = Number(maxPrice);
  }

  if (rating) query.rating = { $gte: Number(rating) };

  const sortFieldMap = {
    'Price: Low to High': { price: 1, _id: -1 },
    'Price: High to Low': { price: -1, _id: -1 },
    'Best Rating': { rating: -1, _id: -1 },
    'Popular': { reviews: -1, rating: -1, _id: -1 },
    'Newest': { createdAt: -1, _id: -1 },
  };
  const sortOptions = sortFieldMap[sort] || { createdAt: -1, _id: -1 };

  const skip = (page - 1) * limit;
  const [count, products] = await Promise.all([
    Product.countDocuments(query),
    Product.find(query).sort(sortOptions).skip(skip).limit(limit),
  ]);

  const seenDbIds = new Set();
  const uniqueProducts = products.filter((p) => {
    const id = String(p._id || p.id || '');
    if (!id || seenDbIds.has(id)) return false;
    seenDbIds.add(id);
    return true;
  });

  res.json({
    success: true,
    products: uniqueProducts,
    page,
    pages: Math.ceil(count / limit) || 1,
    total: count,
    hasMore: (skip + limit) < count,
  });
}));

const findProductById = async (id) => {
  const safeId = String(id || '').trim();
  if (!safeId) return null;

  if (!global.isDbConnected) {
    if (global.deletedProductIds && global.deletedProductIds.has(safeId)) return null;
    const adminMatch = (global.adminProducts || []).find((p) => p._id === safeId);
    if (adminMatch) return adminMatch;

    const idMatch = staticProducts.find(
      (p) => String(p.id) === safeId || String(p._id) === safeId || `static_id_${p.id}` === safeId
    );
    if (idMatch) return { _id: idMatch.id ? String(idMatch.id) : (idMatch._id ? String(idMatch._id) : `static_id_${idMatch.id}`), ...idMatch };

    const skuMatch = staticProducts.find((p) => p.sku === safeId);
    if (skuMatch) return { _id: skuMatch.id ? String(skuMatch.id) : `static_id_${skuMatch.id}`, ...skuMatch };

    return null;
  }

  if (safeId.match(/^[0-9a-fA-F]{24}$/)) {
    const byId = await Product.findById(safeId);
    if (byId) return byId;
  }

  const bySku = await Product.findOne({ sku: safeId });
  if (bySku) return bySku;

  const staticItem = staticProducts.find(
    (p) => String(p.id) === safeId || String(p._id) === safeId || `static_id_${p.id}` === safeId || p.sku === safeId
  );
  if (staticItem) {
    return {
      _id: staticItem.id ? String(staticItem.id) : (staticItem._id ? String(staticItem._id) : `static_id_${staticItem.id}`),
      ...staticItem,
    };
  }

  const idxMatch = safeId.match(/^static_id_(\d+)$/);
  if (idxMatch) {
    const idx = Number(idxMatch[1]);
    if (staticProducts[idx]) {
      const p = staticProducts[idx];
      return {
        _id: p.id ? String(p.id) : (p._id ? String(p._id) : safeId),
        ...p,
      };
    }
  }

  return null;
};

router.get('/reviews/recent', asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(1, Number(req.query.limit) || 6), 12);

  if (!global.isDbConnected) {
    const recent = [...(global.mockReviews || [])]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, limit)
      .map((r) => {
        const product = staticProducts.find(
          (p) => `static_id_${p.id}` === String(r.product)
        ) || (global.adminProducts || []).find((p) => String(p._id) === String(r.product));
        return {
          ...r,
          productName: product?.name || 'Product',
        };
      });
    return res.json({ success: true, reviews: recent });
  }

  const reviews = await Review.find()
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('product', 'name');

  res.json({
    success: true,
    reviews: reviews.map((r) => ({
      _id: r._id,
      userName: r.userName,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
      productName: r.product?.name || 'Product',
    })),
  });
}));

router.get('/:id/reviews', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const product = await findProductById(id);

  if (!product) {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }

  const productId = product._id;
  let reviews = [];
  let userReview = null;
  let canReview = false;

  if (!global.isDbConnected) {
    reviews = (global.mockReviews || [])
      .filter((r) => String(r.product) === String(productId))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    if (req.headers.authorization?.startsWith('Bearer')) {
      try {
        const token = req.headers.authorization.split(' ')[1];
        const decoded = jwt.verify(token, getJwtSecret());
        const userId = decoded.id;

        userReview = reviews.find((r) => r.user === userId) || null;
        canReview = true;
      } catch {
        // ignore invalid token for public reviews list
      }
    }
  } else {
    reviews = await Review.find({ product: productId })
      .sort({ createdAt: -1 })
      .limit(50);

    if (req.headers.authorization?.startsWith('Bearer')) {
      try {
        const token = req.headers.authorization.split(' ')[1];
        const decoded = jwt.verify(token, getJwtSecret());
        const user = await User.findById(decoded.id).select('name blockedUsers');
        if (user) {
          userReview = await Review.findOne({ user: user._id, product: productId });
          canReview = true;

          // Hide reviews this user reported and reviews from users they blocked
          const reported = await ReviewReport.find({
            reporter: user._id,
            review: { $in: reviews.map((r) => r._id) },
          }).select('review');
          const hiddenReviewIds = new Set(reported.map((r) => String(r.review)));
          const blocked = new Set((user.blockedUsers || []).map(String));
          reviews = reviews.filter(
            (r) => !hiddenReviewIds.has(String(r._id)) && !blocked.has(String(r.user)),
          );
        }
      } catch {
        // ignore
      }
    }
  }

  const count = reviews.length;
  const averageRating = count
    ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10
    : product.rating || 0;

  res.json({
    success: true,
    reviews,
    averageRating,
    totalReviews: count || product.reviews || 0,
    userReview,
    canReview,
  });
}));

// Report a review (user-generated content moderation). The review is hidden for the reporter.
router.post('/reviews/:reviewId/report', protect, asyncHandler(async (req, res) => {
  const reason = String(req.body?.reason || '');
  const details = String(req.body?.details || '').trim().slice(0, 500);

  if (!REPORT_REASONS.includes(reason)) {
    return res.status(400).json({ success: false, message: 'Invalid report reason', reasons: REPORT_REASONS });
  }
  if (!global.isDbConnected) {
    return res.status(503).json({ success: false, message: 'Database unavailable' });
  }
  if (!mongoose.Types.ObjectId.isValid(req.params.reviewId)) {
    return res.status(404).json({ success: false, message: 'Review not found' });
  }

  const review = await Review.findById(req.params.reviewId).select('_id user');
  if (!review) {
    return res.status(404).json({ success: false, message: 'Review not found' });
  }
  if (String(review.user) === String(req.user._id)) {
    return res.status(400).json({ success: false, message: 'You cannot report your own review' });
  }

  await ReviewReport.findOneAndUpdate(
    { review: review._id, reporter: req.user._id },
    { reason, details },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  res.status(201).json({ success: true, message: 'Report received. This review is now hidden for you.' });
}));

// Block a reviewer: all of their reviews are hidden for the current user.
router.post('/reviews/block-user', protect, asyncHandler(async (req, res) => {
  const blockedId = String(req.body?.userId || '');

  if (!global.isDbConnected) {
    return res.status(503).json({ success: false, message: 'Database unavailable' });
  }
  if (!mongoose.Types.ObjectId.isValid(blockedId)) {
    return res.status(400).json({ success: false, message: 'Invalid user' });
  }
  if (blockedId === String(req.user._id)) {
    return res.status(400).json({ success: false, message: 'You cannot block yourself' });
  }

  await User.findByIdAndUpdate(req.user._id, { $addToSet: { blockedUsers: blockedId } });
  res.json({ success: true, message: 'User blocked. Their reviews are now hidden for you.' });
}));

router.post('/:id/reviews', protect, asyncHandler(async (req, res) => {
  const { rating, comment, images } = req.body;
  const reviewImages = Array.isArray(images)
    ? images.filter((u) => typeof u === 'string' && u.trim()).slice(0, 5)
    : [];

  if (!rating || rating < 1 || rating > 5) {
    return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
  }

  const product = await findProductById(req.params.id);
  if (!product) {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }

  const productId = product._id;

  if (!global.isDbConnected) {
    if (isProduction) {
      return res.status(503).json({ success: false, message: 'Database unavailable' });
    }

    const existingIdx = global.mockReviews.findIndex(
      (r) => r.user === req.user._id && String(r.product) === String(productId)
    );

    const reviewData = {
      _id: existingIdx > -1 ? global.mockReviews[existingIdx]._id : `review_${Date.now()}`,
      user: req.user._id,
      product: productId,
      rating: Number(rating),
      comment: String(comment || '').trim().slice(0, 500),
      images: reviewImages,
      userName: req.user.name,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (existingIdx > -1) {
      global.mockReviews[existingIdx] = reviewData;
    } else {
      global.mockReviews.push(reviewData);
    }

    const stats = await recalculateProductRating(productId);
    return res.status(existingIdx > -1 ? 200 : 201).json({
      success: true,
      review: reviewData,
      productRating: stats.rating,
      productReviews: stats.count,
    });
  }

  const productIdStr = String(productId);
  if (!productIdStr.match(/^[0-9a-fA-F]{24}$/)) {
    return res.status(400).json({ success: false, message: 'Reviews require a database product' });
  }

  const review = await Review.findOneAndUpdate(
    { user: req.user._id, product: productId },
    {
      user: req.user._id,
      product: productId,
      rating: Number(rating),
      comment: String(comment || '').trim().slice(0, 500),
      images: reviewImages,
      userName: req.user.name,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const stats = await recalculateProductRating(productId);

  res.status(201).json({
    success: true,
    review,
    productRating: stats.rating,
    productReviews: stats.count,
  });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;

  const product = await findProductById(id);
  if (!product) {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }

  res.json(product);
}));

export default router;