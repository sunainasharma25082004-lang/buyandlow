import express from 'express';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import User from '../models/User.js';
import Order from '../models/Order.js';
import Review from '../models/Review.js';
import ReviewReport from '../models/ReviewReport.js';
import CallbackRequest from '../models/CallbackRequest.js';
import AppBanner from '../models/AppBanner.js';
import {
  DEFAULT_APP_BANNERS,
  formatBanner,
  normalizeBannerBody,
} from '../data/appBanners.js';
import { recalculateProductRating } from '../utils/reviews.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import { products as staticProducts } from '../data/products.js';
import asyncHandler from '../utils/asyncHandler.js';
import { isProduction } from '../config/env.js';
import { canCancelOrder, applyCancellation, getOrderStatus } from '../utils/orderHelpers.js';

const router = express.Router();

global.adminProducts = global.adminProducts || [];

const escapeRegex = (string) =>
  string ? String(string).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '';

const sortCategories = (list) =>
  [...list].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

const normalizeCategoryBody = (body) => {
  let subcategories = [];
  if (Array.isArray(body.subcategories)) {
    subcategories = body.subcategories.map((s) => String(s).trim()).filter(Boolean);
  } else if (typeof body.subcategories === 'string') {
    subcategories = body.subcategories.split(',').map((s) => s.trim()).filter(Boolean);
  }
  const seen = new Set();
  const dedupedSubcategories = [];
  for (const sub of subcategories) {
    const lower = sub.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      dedupedSubcategories.push(sub);
    }
  }

  return {
    name: body.name?.trim(),
    title: body.title?.trim() || body.name?.trim(),
    image: body.image?.trim() || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&q=80',
    description: body.description?.trim() || '',
    subcategories: dedupedSubcategories,
    sortOrder: body.sortOrder !== undefined && body.sortOrder !== '' ? Number(body.sortOrder) : 0,
    isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
    showOnHome: body.showOnHome !== undefined ? Boolean(body.showOnHome) : true,
  };
};

const findOfflineCategory = (id) =>
  (global.adminCategories || []).find((c) => c._id === id);

const categoryInUse = async (name, excludeId = null) => {
  if (!global.isDbConnected) {
    const allProducts = getAllProductsOffline();
    return allProducts.some(
      (p) => String(p.category).toLowerCase() === String(name).toLowerCase()
    );
  }

  const query = { category: new RegExp(`^${name}$`, 'i') };
  if (excludeId) {
    const cat = await Category.findById(excludeId);
    if (cat && cat.name.toLowerCase() === name.toLowerCase()) return false;
  }
  const count = await Product.countDocuments(query);
  return count > 0;
};

const MOCK_USERS = [
  {
    _id: 'mock_user_id_12345',
    name: 'Demo User',
    email: 'demo@truemart.com',
    role: 'user',
    createdAt: new Date().toISOString(),
  },
  {
    _id: 'mock_admin_id',
    name: 'Admin',
    email: 'admin@buylow.store',
    role: 'admin',
    createdAt: new Date().toISOString(),
  },
];

global.mockUsers = global.mockUsers || MOCK_USERS;

const requireDbOrOffline = (res) => {
  if (!global.isDbConnected && isProduction) {
    res.status(503).json({ success: false, message: 'Database unavailable' });
    return false;
  }
  return true;
};

const VALID_STATUSES = ['placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'];

const applyOrderUpdates = (order, body) => {
  const { isPaid, isDelivered, orderStatus, expectedDeliveryDate, deliveryNote } = body;

  if (isPaid !== undefined) {
    order.isPaid = isPaid;
    order.paidAt = isPaid ? (order.paidAt || new Date()) : null;
    if (isPaid && order.orderStatus === 'placed') {
      order.orderStatus = 'confirmed';
    }
  }

  if (orderStatus !== undefined) {
    if (!VALID_STATUSES.includes(orderStatus)) {
      return 'Invalid order status';
    }

    if (orderStatus === 'cancelled') {
      const check = canCancelOrder(order);
      if (!check.ok) return check.message;
      applyCancellation(order, body.cancelReason);
      return null;
    }

    const currentStatus = getOrderStatus(order);
    if (currentStatus === 'cancelled') {
      return 'Cancelled orders cannot be updated';
    }

    order.orderStatus = orderStatus;
    if (orderStatus === 'delivered') {
      order.isDelivered = true;
      order.deliveredAt = order.deliveredAt || new Date();
    }
  }

  if (isDelivered !== undefined) {
    order.isDelivered = isDelivered;
    order.deliveredAt = isDelivered ? (order.deliveredAt || new Date()) : null;
    if (isDelivered) order.orderStatus = 'delivered';
  }

  if (expectedDeliveryDate !== undefined) {
    order.expectedDeliveryDate = expectedDeliveryDate ? new Date(expectedDeliveryDate) : null;
  }

  if (deliveryNote !== undefined) {
    order.deliveryNote = String(deliveryNote).trim().slice(0, 500);
  }

  return null;
};
const getAllProductsOffline = () => {
  const deletedSet = global.deletedProductIds || new Set();
  const staticMapped = staticProducts
    .filter((p, i) => {
      const id1 = `static_id_${p.id || i}`;
      const id2 = String(p.id || '');
      const id3 = String(p._id || '');
      return !deletedSet.has(id1) && !deletedSet.has(id2) && !deletedSet.has(id3);
    })
    .map((p, i) => ({
      _id: `static_id_${p.id || i}`,
      ...p,
      isActive: p.isActive !== undefined ? p.isActive : true,
    }));
  const adminList = (global.adminProducts || []).filter((p) => !deletedSet.has(String(p._id)));
  return [...adminList, ...staticMapped];
};

router.get('/dashboard', protect, admin, asyncHandler(async (req, res) => {
  if (!requireDbOrOffline(res)) return;

  if (!global.isDbConnected) {
    const allProducts = getAllProductsOffline();
    const allOrders = global.mockOrders || [];
    const paidOrders = allOrders.filter((o) => o.isPaid);
    const revenue = paidOrders.reduce((sum, o) => sum + (o.totalPrice || 0), 0);

    return res.json({
      success: true,
      totalUsers: global.mockUsers.length,
      totalProducts: allProducts.length,
      totalOrders: allOrders.length,
      paidOrders: paidOrders.length,
      pendingOrders: allOrders.length - paidOrders.length,
      totalRevenue: revenue,
      recentOrders: allOrders.slice(-5).reverse(),
    });
  }

  const [totalUsers, totalProducts, totalOrders, paidOrders, orders] = await Promise.all([
    User.countDocuments(),
    Product.countDocuments(),
    Order.countDocuments(),
    Order.countDocuments({ isPaid: true }),
    Order.find().populate('user', 'name email').sort({ createdAt: -1 }).limit(5),
  ]);

  const revenueResult = await Order.aggregate([
    { $match: { isPaid: true } },
    { $group: { _id: null, total: { $sum: '$totalPrice' } } },
  ]);

  res.json({
    success: true,
    totalUsers,
    totalProducts,
    totalOrders,
    paidOrders,
    pendingOrders: totalOrders - paidOrders,
    totalRevenue: revenueResult[0]?.total || 0,
    recentOrders: orders,
  });
}));

router.get('/users', protect, admin, asyncHandler(async (req, res) => {
  if (!requireDbOrOffline(res)) return;

  if (!global.isDbConnected) {
    return res.json(global.mockUsers);
  }

  const users = await User.find().select('-password').sort({ createdAt: -1 });
  res.json(users);
}));

router.get('/orders', protect, admin, asyncHandler(async (req, res) => {
  if (!requireDbOrOffline(res)) return;

  if (!global.isDbConnected) {
    const orders = (global.mockOrders || []).map((o) => {
      const user = global.mockUsers.find((u) => u._id === o.user);
      return { ...o, user: user ? { name: user.name, email: user.email } : null };
    });
    orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return res.json(orders);
  }

  const orders = await Order.find()
    .populate('user', 'name email')
    .sort({ createdAt: -1 });
  res.json(orders);
}));

router.put('/orders/:id', protect, admin, asyncHandler(async (req, res) => {
  if (!requireDbOrOffline(res)) return;

  if (!global.isDbConnected) {
    const idx = (global.mockOrders || []).findIndex((o) => o._id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, message: 'Order not found' });

    const err = applyOrderUpdates(global.mockOrders[idx], req.body);
    if (err) return res.status(400).json({ success: false, message: err });

    global.mockOrders[idx].updatedAt = new Date().toISOString();
    return res.json(global.mockOrders[idx]);
  }

  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

  const prevStatus = order.orderStatus;
  const err = applyOrderUpdates(order, req.body);
  if (err) return res.status(400).json({ success: false, message: err });

  const updated = await order.save();

  if (prevStatus !== 'cancelled' && updated.orderStatus === 'cancelled') {
    for (const item of updated.orderItems || []) {
      if (item.product) {
        await Product.findByIdAndUpdate(item.product, {
          $inc: { stock: Number(item.quantity) || 1 },
        });
      }
    }
  }

  res.json(updated);
}));

router.get('/products', protect, admin, asyncHandler(async (req, res) => {
  if (!requireDbOrOffline(res)) return;

  if (!global.isDbConnected) {
    return res.json(getAllProductsOffline());
  }

  const products = await Product.find().sort({ createdAt: -1 });
  res.json(products);
}));

router.get('/products/:id', protect, admin, asyncHandler(async (req, res) => {
  if (!requireDbOrOffline(res)) return;

  const safeId = String(req.params.id || '').trim();

  if (!global.isDbConnected) {
    const all = getAllProductsOffline();
    const found = all.find((p) => String(p._id) === safeId || String(p.id) === safeId || p.sku === safeId);
    if (!found) return res.status(404).json({ success: false, message: 'Product not found' });
    return res.json(found);
  }

  let product = null;
  if (safeId.match(/^[0-9a-fA-F]{24}$/)) {
    product = await Product.findById(safeId);
  }
  if (!product) {
    product = await Product.findOne({ sku: safeId });
  }
  if (!product) {
    const all = getAllProductsOffline();
    product = all.find((p) => String(p._id) === safeId || String(p.id) === safeId || p.sku === safeId);
  }

  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  res.json(product);
}));

router.post('/products', protect, admin, asyncHandler(async (req, res) => {
  if (!requireDbOrOffline(res)) return;

  const {
    name, price, oldPrice, rating, reviews, image, images,
    badge, category, categoryId, subcategory, brand, sku, stock, colors, description, keyFeatures, tags, isActive,
  } = req.body;

  if (!name || !String(name).trim()) {
    return res.status(400).json({ success: false, message: 'Product name is required' });
  }

  const finalPrice = price !== undefined && price !== '' && !isNaN(Number(price)) ? Math.max(0, Number(price)) : 0;
  const defaultImage = 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80';
  const cleanImages = Array.isArray(images)
    ? images.map((i) => (typeof i === 'string' ? i.trim() : '')).filter(Boolean)
    : [];
  const finalImage = (image && String(image).trim()) || (cleanImages.length > 0 ? cleanImages[0] : defaultImage);
  const finalImages = cleanImages.length > 0 ? cleanImages : [finalImage];

  let resolvedCategory = (category && String(category).trim()) || '';
  let resolvedCategoryId = (categoryId && String(categoryId).trim()) || '';
  const resolvedSubcategory = (subcategory && String(subcategory).trim()) || '';

  // Resolve category by ID or name
  let targetCat = null;
  const rawId = resolvedCategoryId || (resolvedCategory.match(/^[0-9a-fA-F]{24}$/) || resolvedCategory.startsWith('cat_') ? resolvedCategory : null);

  if (global.isDbConnected) {
    if (rawId && mongoose.isValidObjectId(rawId)) {
      targetCat = await Category.findById(rawId);
    }
    if (!targetCat && rawId) {
      targetCat = await Category.findOne({ _id: rawId });
    }
    if (!targetCat && resolvedCategory) {
      targetCat = await Category.findOne({
        $or: [
          { name: new RegExp(`^${escapeRegex(resolvedCategory)}$`, 'i') },
          { title: new RegExp(`^${escapeRegex(resolvedCategory)}$`, 'i') },
        ],
      });
    }

    if (targetCat) {
      resolvedCategoryId = String(targetCat._id);
      resolvedCategory = targetCat.name;
      if (resolvedSubcategory) {
        await Category.updateOne(
          { _id: targetCat._id },
          { $addToSet: { subcategories: resolvedSubcategory } }
        ).catch(() => {});
      }
    } else {
      // Auto-create category if a name was provided, or fallback to first active category
      let catToUse = resolvedCategory;
      if (!catToUse) {
        const firstCat = await Category.findOne({ isActive: true });
        if (firstCat) {
          targetCat = firstCat;
          resolvedCategoryId = String(firstCat._id);
          resolvedCategory = firstCat.name;
        } else {
          catToUse = 'General';
        }
      }

      if (!targetCat) {
        const created = await Category.create({
          name: catToUse,
          title: catToUse,
          image: defaultImage,
          subcategories: resolvedSubcategory ? [resolvedSubcategory] : [],
          isActive: true,
        });
        resolvedCategoryId = String(created._id);
        resolvedCategory = created.name;
      }
    }
  } else {
    // In-memory offline
    targetCat = (global.adminCategories || []).find(
      (c) =>
        (rawId && String(c._id) === String(rawId)) ||
        (resolvedCategory && c.name.toLowerCase() === resolvedCategory.toLowerCase()) ||
        (resolvedCategory && c.title?.toLowerCase() === resolvedCategory.toLowerCase())
    );

    if (targetCat) {
      resolvedCategoryId = String(targetCat._id);
      resolvedCategory = targetCat.name;
      if (resolvedSubcategory) {
        targetCat.subcategories = targetCat.subcategories || [];
        if (!targetCat.subcategories.includes(resolvedSubcategory)) {
          targetCat.subcategories.push(resolvedSubcategory);
        }
      }
    } else {
      const catToUse = resolvedCategory || (global.adminCategories && global.adminCategories[0]?.name) || 'General';
      const created = {
        _id: `cat_${Date.now()}`,
        name: catToUse,
        title: catToUse,
        image: defaultImage,
        subcategories: resolvedSubcategory ? [resolvedSubcategory] : [],
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      global.adminCategories = global.adminCategories || [];
      global.adminCategories.push(created);
      resolvedCategoryId = created._id;
      resolvedCategory = created.name;
    }
  }

  const generatedSku = sku && String(sku).trim()
    ? String(sku).trim()
    : `TRD-${(resolvedCategory || 'GEN').toUpperCase().substring(0, 3)}-${Date.now().toString().slice(-6)}`;

  const productData = {
    name: String(name).trim(),
    price: finalPrice,
    oldPrice: oldPrice && !isNaN(Number(oldPrice)) ? Number(oldPrice) : null,
    rating: rating !== undefined && !isNaN(Number(rating)) ? Number(rating) : 4.5,
    reviews: reviews !== undefined && !isNaN(Number(reviews)) ? Number(reviews) : 0,
    image: finalImage,
    images: finalImages,
    badge: badge || null,
    category: resolvedCategory,
    categoryId: resolvedCategoryId,
    subcategory: resolvedSubcategory,
    brand: brand || 'BuyLow',
    sku: generatedSku,
    stock: stock !== undefined && stock !== '' && !isNaN(Number(stock)) ? Number(stock) : 10,
    colors: colors || [],
    keyFeatures: Array.isArray(keyFeatures) ? keyFeatures.filter((k) => k && k.title && k.desc) : [],
    tags: tags || [],
    isActive: isActive !== undefined ? Boolean(isActive) : true,
  };

  if (!global.isDbConnected) {
    const newProduct = {
      _id: `admin_prod_${Date.now()}`,
      ...productData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    global.adminProducts.unshift(newProduct);
    return res.status(201).json(newProduct);
  }

  const product = await Product.create(productData);
  res.status(201).json(product);
}));

router.put('/products/:id', protect, admin, asyncHandler(async (req, res) => {
  if (!requireDbOrOffline(res)) return;

  const targetId = String(req.params.id || '').trim();

  if (!global.isDbConnected) {
    let idx = global.adminProducts.findIndex((p) => p._id === targetId || p.sku === targetId);

    if (idx === -1) {
      // If it is a static product, promote it to an editable admin product
      const staticMatch = staticProducts.find(
        (p) => `static_id_${p.id}` === targetId || String(p.id) === targetId || p.sku === targetId
      );
      if (staticMatch) {
        const cloned = {
          _id: targetId,
          ...staticMatch,
          createdAt: new Date().toISOString(),
        };
        global.adminProducts.unshift(cloned);
        idx = 0;
      }
    }

    if (idx === -1) return res.status(404).json({ success: false, message: 'Product not found' });

    const cleanImgs = req.body.images !== undefined
      ? (Array.isArray(req.body.images) ? req.body.images.filter(Boolean) : [])
      : global.adminProducts[idx].images || [];

    let resolvedCategory = req.body.category !== undefined ? String(req.body.category).trim() : global.adminProducts[idx].category;
    let resolvedCategoryId = req.body.categoryId !== undefined ? String(req.body.categoryId).trim() : (global.adminProducts[idx].categoryId || '');

    if (req.body.categoryId || req.body.category) {
      const matchCat = (global.adminCategories || []).find((c) =>
        (req.body.categoryId && String(c._id) === String(req.body.categoryId)) ||
        (req.body.category && (
          c.name.toLowerCase() === String(req.body.category).trim().toLowerCase() ||
          String(c._id) === String(req.body.category).trim()
        ))
      );
      if (matchCat) {
        resolvedCategory = matchCat.name;
        resolvedCategoryId = String(matchCat._id);
      }
    }

    global.adminProducts[idx] = {
      ...global.adminProducts[idx],
      ...req.body,
      category: resolvedCategory,
      categoryId: resolvedCategoryId,
      images: cleanImgs.length > 0 ? cleanImgs : (req.body.image ? [req.body.image] : global.adminProducts[idx].images),
      image: req.body.image || (cleanImgs.length > 0 ? cleanImgs[0] : global.adminProducts[idx].image),
      price: req.body.price !== undefined ? Number(req.body.price) : global.adminProducts[idx].price,
      oldPrice: req.body.oldPrice !== undefined ? (req.body.oldPrice ? Number(req.body.oldPrice) : null) : global.adminProducts[idx].oldPrice,
      stock: req.body.stock !== undefined ? Number(req.body.stock) : global.adminProducts[idx].stock,
      isActive: req.body.isActive !== undefined ? Boolean(req.body.isActive) : global.adminProducts[idx].isActive !== false,
      subcategory: req.body.subcategory !== undefined ? String(req.body.subcategory).trim() : global.adminProducts[idx].subcategory || '',
      updatedAt: new Date().toISOString(),
    };

    if (global.adminProducts[idx].subcategory && global.adminProducts[idx].category) {
      const catObj = (global.adminCategories || []).find(
        (c) =>
          (global.adminProducts[idx].categoryId && String(c._id) === String(global.adminProducts[idx].categoryId)) ||
          c.name.toLowerCase() === global.adminProducts[idx].category.toLowerCase()
      );
      if (catObj) {
        catObj.subcategories = catObj.subcategories || [];
        if (!catObj.subcategories.includes(global.adminProducts[idx].subcategory)) {
          catObj.subcategories.push(global.adminProducts[idx].subcategory);
        }
      }
    }

    return res.json(global.adminProducts[idx]);
  }

  let product = null;
  if (targetId.match(/^[0-9a-fA-F]{24}$/)) {
    product = await Product.findById(targetId);
  }
  if (!product) {
    product = await Product.findOne({ sku: targetId });
  }
  if (!product) {
    // If product is in master seed catalog, promote it to MongoDB
    const staticMatch = staticProducts.find(
      (p, i) =>
        String(p.id) === targetId ||
        String(p._id) === targetId ||
        p.sku === targetId ||
        targetId === `static_id_${p.id || i}`
    );
    if (staticMatch) {
      const { id, _id, ...cleanProps } = staticMatch;
      product = new Product({
        _id: targetId.match(/^[0-9a-fA-F]{24}$/) ? targetId : undefined,
        ...cleanProps,
      });
    }
  }
  if (!product) {
    const adminMatch = (global.adminProducts || []).find(
      (p) => String(p._id) === targetId || String(p.id) === targetId || p.sku === targetId
    );
    if (adminMatch) {
      const { id, _id, ...cleanProps } = adminMatch;
      product = new Product({
        _id: targetId.match(/^[0-9a-fA-F]{24}$/) ? targetId : undefined,
        ...cleanProps,
      });
    }
  }

  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

  const fields = [
    'name', 'price', 'oldPrice', 'rating', 'reviews', 'image', 'images',
    'badge', 'category', 'categoryId', 'subcategory', 'brand', 'stock', 'colors', 'description', 'keyFeatures', 'tags', 'isActive',
  ];

  fields.forEach((field) => {
    if (req.body[field] !== undefined) product[field] = req.body[field];
  });

  if (req.body.categoryId !== undefined || req.body.category !== undefined) {
    let targetCat = null;
    const catIdToCheck = req.body.categoryId || (mongoose.Types.ObjectId.isValid(req.body.category) ? req.body.category : null);
    if (catIdToCheck) {
      if (mongoose.Types.ObjectId.isValid(catIdToCheck)) {
        targetCat = await Category.findById(catIdToCheck);
      }
      if (!targetCat) {
        targetCat = await Category.findOne({ _id: catIdToCheck });
      }
    }
    if (!targetCat && req.body.category) {
      targetCat = await Category.findOne({
        name: new RegExp(`^${escapeRegex(String(req.body.category).trim())}$`, 'i'),
      });
    }

    if (targetCat) {
      product.categoryId = String(targetCat._id);
      product.category = targetCat.name;
    } else {
      if (req.body.categoryId !== undefined) product.categoryId = String(req.body.categoryId).trim();
      if (req.body.category !== undefined) product.category = String(req.body.category).trim();
    }
  }

  // Sanitize SKU: empty string causes MongoDB E11000 sparse unique index collision
  if (req.body.sku !== undefined) {
    const trimmed = String(req.body.sku || '').trim();
    if (trimmed) {
      product.sku = trimmed;
    } else {
      product.sku = undefined;
      product.set('sku', undefined);
    }
  } else if (!product.sku || !String(product.sku).trim()) {
    product.sku = undefined;
    product.set('sku', undefined);
  }

  // Sanitize keyFeatures: only keep valid entries with title and desc
  if (Array.isArray(product.keyFeatures)) {
    product.keyFeatures = product.keyFeatures.filter((kf) => kf && kf.title && kf.desc);
  } else {
    product.keyFeatures = [];
  }

  if (Array.isArray(req.body.images)) {
    const clean = req.body.images.map((i) => (typeof i === 'string' ? i.trim() : '')).filter(Boolean);
    product.images = clean;
    if (!product.image && clean.length > 0) {
      product.image = clean[0];
    }
  }

  product = await product.save();

  // Also update in-memory cache if present
  if (global.adminProducts) {
    const adminIdx = global.adminProducts.findIndex(
      (p) => String(p._id) === targetId || String(p.id) === targetId
    );
    if (adminIdx !== -1) {
      global.adminProducts[adminIdx] = product.toObject ? product.toObject() : product;
    }
  }

  if (product.subcategory && product.category) {
    await Category.updateOne(
      {
        $or: [
          ...(product.categoryId && mongoose.Types.ObjectId.isValid(product.categoryId) ? [{ _id: product.categoryId }] : []),
          { name: new RegExp(`^${escapeRegex(product.category)}$`, 'i') },
        ],
      },
      { $addToSet: { subcategories: product.subcategory.trim() } }
    ).catch(() => {});
  }

  res.json(product);
}));

router.delete('/products/:id', protect, admin, asyncHandler(async (req, res) => {
  if (!requireDbOrOffline(res)) return;
  const targetId = String(req.params.id || '').trim();

  if (!global.deletedProductIds) global.deletedProductIds = new Set();
  global.deletedProductIds.add(targetId);

  if (!global.isDbConnected) {
    if (global.adminProducts) {
      global.adminProducts = global.adminProducts.filter(
        (p) => String(p._id) !== targetId && String(p.id) !== targetId && p.sku !== targetId
      );
    }
    return res.json({ success: true, message: 'Product deleted' });
  }

  let product = null;
  if (targetId.match(/^[0-9a-fA-F]{24}$/)) {
    product = await Product.findById(targetId);
  }
  if (!product) {
    product = await Product.findOne({ sku: targetId });
  }

  if (product) {
    await product.deleteOne();
  }

  if (global.adminProducts) {
    global.adminProducts = global.adminProducts.filter(
      (p) => String(p._id) !== targetId && String(p.id) !== targetId && p.sku !== targetId
    );
  }

  res.json({ success: true, message: 'Product deleted' });
}));

router.get('/categories', protect, admin, asyncHandler(async (req, res) => {
  if (!requireDbOrOffline(res)) return;

  if (!global.isDbConnected) {
    return res.json(sortCategories(global.adminCategories || []));
  }

  const categories = await Category.find().sort({ sortOrder: 1, name: 1 });
  res.json(categories);
}));

router.post('/categories', protect, admin, asyncHandler(async (req, res) => {
  if (!requireDbOrOffline(res)) return;

  const data = normalizeCategoryBody(req.body);
  if (!data.name) {
    return res.status(400).json({ success: false, message: 'Category name is required' });
  }
  if (!data.image) {
    data.image = 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&q=80';
  }

  if (!global.isDbConnected) {
    const exists = (global.adminCategories || []).some(
      (c) => c.name.toLowerCase() === data.name.toLowerCase()
    );
    if (exists) {
      return res.status(400).json({ success: false, message: 'Category already exists' });
    }

    const newCategory = {
      _id: `cat_${Date.now()}`,
      ...data,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    global.adminCategories.unshift(newCategory);
    return res.status(201).json(newCategory);
  }

  const existing = await Category.findOne({ name: new RegExp(`^${escapeRegex(data.name)}$`, 'i') });
  if (existing) {
    return res.status(400).json({ success: false, message: 'Category already exists' });
  }

  try {
    const category = await Category.create(data);
    return res.status(201).json(category);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ success: false, message: 'Category already exists' });
    }
    throw err;
  }
}));

router.put('/categories/:id', protect, admin, asyncHandler(async (req, res) => {
  if (!requireDbOrOffline(res)) return;

  const data = normalizeCategoryBody(req.body);
  if (!data.name) {
    return res.status(400).json({ success: false, message: 'Category name is required' });
  }
  if (!data.image) {
    data.image = 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&q=80';
  }

  if (!global.isDbConnected) {
    const idx = (global.adminCategories || []).findIndex((c) => c._id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'Category not found' });
    }

    const duplicate = (global.adminCategories || []).some(
      (c, i) => i !== idx && c.name.toLowerCase() === data.name.toLowerCase()
    );
    if (duplicate) {
      return res.status(400).json({ success: false, message: 'Category name already in use' });
    }

    global.adminCategories[idx] = {
      ...global.adminCategories[idx],
      ...data,
      updatedAt: new Date().toISOString(),
    };
    return res.json(global.adminCategories[idx]);
  }

  const category = await Category.findById(req.params.id);
  if (!category) {
    return res.status(404).json({ success: false, message: 'Category not found' });
  }

  const duplicate = await Category.findOne({
    _id: { $ne: req.params.id },
    name: new RegExp(`^${escapeRegex(data.name)}$`, 'i'),
  });
  if (duplicate) {
    return res.status(400).json({ success: false, message: 'Category name already in use' });
  }

  try {
    Object.assign(category, data);
    const updated = await category.save();
    return res.json(updated);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ success: false, message: 'Category name already in use' });
    }
    throw err;
  }
}));

router.delete('/categories/:id', protect, admin, asyncHandler(async (req, res) => {
  if (!requireDbOrOffline(res)) return;

  if (!global.isDbConnected) {
    const category = findOfflineCategory(req.params.id);
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found' });
    }

    const inUse = await categoryInUse(category.name);
    if (inUse) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete category that has products. Reassign products first.',
      });
    }

    global.adminCategories = global.adminCategories.filter((c) => c._id !== req.params.id);
    return res.json({ success: true, message: 'Category removed' });
  }

  const category = await Category.findById(req.params.id);
  if (!category) {
    return res.status(404).json({ success: false, message: 'Category not found' });
  }

  const inUse = await Product.countDocuments({
    category: new RegExp(`^${category.name}$`, 'i'),
  });
  if (inUse > 0) {
    return res.status(400).json({
      success: false,
      message: 'Cannot delete category that has products. Reassign products first.',
    });
  }

  await category.deleteOne();
  res.json({ success: true, message: 'Category removed' });
}));

router.get('/reviews', protect, admin, asyncHandler(async (req, res) => {
  if (!global.isDbConnected) {
    if (isProduction) {
      return res.status(503).json({ success: false, message: 'Database unavailable' });
    }
    const reviews = [...(global.mockReviews || [])].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
    return res.json(reviews);
  }

  const reviews = await Review.find()
    .sort({ createdAt: -1 })
    .populate('product', 'name image')
    .populate('user', 'name email');

  res.json(reviews);
}));

router.put('/reviews/:id', protect, admin, asyncHandler(async (req, res) => {
  const { rating, comment, userName, images } = req.body;

  if (rating != null && (rating < 1 || rating > 5)) {
    return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
  }

  const normalizeImages = (value, fallback = []) => {
    if (value === undefined) return fallback;
    if (!Array.isArray(value)) return fallback;
    return value.filter((u) => typeof u === 'string' && u.trim()).slice(0, 5);
  };

  if (!global.isDbConnected) {
    if (isProduction) {
      return res.status(503).json({ success: false, message: 'Database unavailable' });
    }
    const idx = global.mockReviews.findIndex((r) => r._id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }
    global.mockReviews[idx] = {
      ...global.mockReviews[idx],
      rating: rating != null ? Number(rating) : global.mockReviews[idx].rating,
      comment: comment !== undefined ? String(comment).trim().slice(0, 500) : global.mockReviews[idx].comment,
      userName: userName?.trim() || global.mockReviews[idx].userName,
      images: normalizeImages(images, global.mockReviews[idx].images || []),
      updatedAt: new Date().toISOString(),
    };
    await recalculateProductRating(global.mockReviews[idx].product);
    return res.json(global.mockReviews[idx]);
  }

  const review = await Review.findById(req.params.id);
  if (!review) {
    return res.status(404).json({ success: false, message: 'Review not found' });
  }

  if (rating != null) review.rating = Number(rating);
  if (comment !== undefined) review.comment = String(comment).trim().slice(0, 500);
  if (userName?.trim()) review.userName = userName.trim();
  if (images !== undefined) review.images = normalizeImages(images);

  await review.save();
  await recalculateProductRating(review.product);

  const populated = await Review.findById(review._id)
    .populate('product', 'name image')
    .populate('user', 'name email');

  res.json(populated);
}));

router.delete('/reviews/:id', protect, admin, asyncHandler(async (req, res) => {
  if (!global.isDbConnected) {
    if (isProduction) {
      return res.status(503).json({ success: false, message: 'Database unavailable' });
    }
    const idx = global.mockReviews.findIndex((r) => r._id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }
    const productId = global.mockReviews[idx].product;
    global.mockReviews.splice(idx, 1);
    await recalculateProductRating(productId);
    return res.json({ success: true, message: 'Review deleted' });
  }

  const review = await Review.findById(req.params.id);
  if (!review) {
    return res.status(404).json({ success: false, message: 'Review not found' });
  }

  const productId = review.product;
  await review.deleteOne();
  await ReviewReport.deleteMany({ review: review._id });
  await recalculateProductRating(productId);

  res.json({ success: true, message: 'Review deleted' });
}));

// Reported reviews (user-generated content moderation)
router.get('/review-reports', protect, admin, asyncHandler(async (req, res) => {
  if (!global.isDbConnected) {
    return res.status(503).json({ success: false, message: 'Database unavailable' });
  }

  const reports = await ReviewReport.find()
    .sort({ createdAt: -1 })
    .populate({
      path: 'review',
      select: 'comment rating userName images product user createdAt',
      populate: [
        { path: 'product', select: 'name image' },
        { path: 'user', select: 'name email' },
      ],
    })
    .populate('reporter', 'name email');

  res.json(reports);
}));

// Dismiss a report without deleting the review
router.delete('/review-reports/:id', protect, admin, asyncHandler(async (req, res) => {
  if (!global.isDbConnected) {
    return res.status(503).json({ success: false, message: 'Database unavailable' });
  }

  const report = await ReviewReport.findById(req.params.id);
  if (!report) {
    return res.status(404).json({ success: false, message: 'Report not found' });
  }
  await report.deleteOne();
  res.json({ success: true, message: 'Report dismissed' });
}));

router.get('/callbacks', protect, admin, asyncHandler(async (req, res) => {
  if (!global.isDbConnected) {
    if (isProduction) {
      return res.status(503).json({ success: false, message: 'Database unavailable' });
    }
    const callbacks = [...(global.mockCallbacks || [])].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    );
    return res.json(callbacks);
  }

  const callbacks = await CallbackRequest.find()
    .sort({ createdAt: -1 })
    .populate('user', 'name email');

  res.json(callbacks);
}));

router.put('/callbacks/:id', protect, admin, asyncHandler(async (req, res) => {
  const { status } = req.body;
  const allowed = ['pending', 'contacted', 'resolved'];

  if (status && !allowed.includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid status' });
  }

  if (!global.isDbConnected) {
    if (isProduction) {
      return res.status(503).json({ success: false, message: 'Database unavailable' });
    }
    const idx = global.mockCallbacks.findIndex((c) => c._id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'Callback request not found' });
    }
    if (status) global.mockCallbacks[idx].status = status;
    global.mockCallbacks[idx].updatedAt = new Date().toISOString();
    return res.json(global.mockCallbacks[idx]);
  }

  const callback = await CallbackRequest.findById(req.params.id);
  if (!callback) {
    return res.status(404).json({ success: false, message: 'Callback request not found' });
  }

  if (status) callback.status = status;
  await callback.save();

  const populated = await CallbackRequest.findById(callback._id).populate('user', 'name email');
  res.json(populated);
}));

router.delete('/callbacks/:id', protect, admin, asyncHandler(async (req, res) => {
  if (!global.isDbConnected) {
    if (isProduction) {
      return res.status(503).json({ success: false, message: 'Database unavailable' });
    }
    const idx = global.mockCallbacks.findIndex((c) => c._id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'Callback request not found' });
    }
    global.mockCallbacks.splice(idx, 1);
    return res.json({ success: true, message: 'Callback request deleted' });
  }

  const callback = await CallbackRequest.findById(req.params.id);
  if (!callback) {
    return res.status(404).json({ success: false, message: 'Callback request not found' });
  }

  await callback.deleteOne();
  res.json({ success: true, message: 'Callback request deleted' });
}));

const getMockAppBanners = () => {
  if (!global.mockAppBanners) {
    global.mockAppBanners = DEFAULT_APP_BANNERS.map((item, index) => ({
      ...item,
      _id: `mock_banner_${index + 1}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
  }
  return global.mockAppBanners;
};

const seedAppBannersIfEmpty = async () => {
  const count = await AppBanner.countDocuments();
  if (count > 0) return;
  await AppBanner.insertMany(DEFAULT_APP_BANNERS);
};

const validateBannerPayload = (payload) => {
  if (!payload.label) return 'Banner label is required';
  if (!payload.title) return 'Banner title is required';
  if (!payload.image) return 'Banner image is required';
  return null;
};

router.get('/app-banners', protect, admin, asyncHandler(async (_req, res) => {
  if (!global.isDbConnected) {
    if (isProduction) {
      return res.status(503).json({ success: false, message: 'Database unavailable' });
    }
    const banners = [...getMockAppBanners()]
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map(formatBanner);
    return res.json(banners);
  }

  await seedAppBannersIfEmpty();
  const banners = await AppBanner.find().sort({ sortOrder: 1, createdAt: 1 });
  res.json(banners.map(formatBanner));
}));

router.post('/app-banners', protect, admin, asyncHandler(async (req, res) => {
  const payload = normalizeBannerBody(req.body);
  const validationError = validateBannerPayload(payload);
  if (validationError) {
    return res.status(400).json({ success: false, message: validationError });
  }

  if (!global.isDbConnected) {
    if (isProduction) {
      return res.status(503).json({ success: false, message: 'Database unavailable' });
    }
    const banner = {
      ...payload,
      _id: `mock_banner_${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    global.mockAppBanners = [...getMockAppBanners(), banner];
    return res.status(201).json(formatBanner(banner));
  }

  const banner = await AppBanner.create(payload);
  res.status(201).json(formatBanner(banner));
}));

router.put('/app-banners/:id', protect, admin, asyncHandler(async (req, res) => {
  const payload = normalizeBannerBody(req.body);
  const validationError = validateBannerPayload(payload);
  if (validationError) {
    return res.status(400).json({ success: false, message: validationError });
  }

  if (!global.isDbConnected) {
    if (isProduction) {
      return res.status(503).json({ success: false, message: 'Database unavailable' });
    }
    const banners = getMockAppBanners();
    const idx = banners.findIndex((item) => String(item._id) === String(req.params.id));
    if (idx === -1) {
      const newMock = {
        _id: String(req.params.id),
        ...payload,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      banners.push(newMock);
      global.mockAppBanners = banners;
      return res.json(formatBanner(newMock));
    }
    banners[idx] = {
      ...banners[idx],
      ...payload,
      updatedAt: new Date().toISOString(),
    };
    global.mockAppBanners = banners;
    return res.json(formatBanner(banners[idx]));
  }

  const isMongoId = mongoose.Types.ObjectId.isValid(req.params.id);
  let banner = null;
  if (isMongoId) {
    banner = await AppBanner.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    });
  }
  if (!banner) {
    banner = await AppBanner.findOne({ _id: req.params.id }).catch(() => null);
    if (banner) {
      Object.assign(banner, payload);
      banner = await banner.save();
    } else {
      banner = await AppBanner.create({
        ...payload,
        ...(isMongoId ? { _id: req.params.id } : {}),
      });
    }
  }
  res.json(formatBanner(banner));
}));

router.delete('/app-banners/:id', protect, admin, asyncHandler(async (req, res) => {
  if (!global.isDbConnected) {
    if (isProduction) {
      return res.status(503).json({ success: false, message: 'Database unavailable' });
    }
    const banners = getMockAppBanners();
    global.mockAppBanners = banners.filter((item) => String(item._id) !== String(req.params.id));
    return res.json({ success: true, message: 'App banner deleted' });
  }

  const isMongoId = mongoose.Types.ObjectId.isValid(req.params.id);
  let banner = null;
  if (isMongoId) {
    banner = await AppBanner.findById(req.params.id);
  }
  if (!banner) {
    banner = await AppBanner.findOne({ _id: req.params.id }).catch(() => null);
  }
  if (banner) {
    await banner.deleteOne();
  }
  res.json({ success: true, message: 'App banner deleted' });
}));

router.delete('/products/:id', protect, admin, asyncHandler(async (req, res) => {
  if (!requireDbOrOffline(res)) return;

  const targetId = String(req.params.id || '').trim();
  global.deletedProductIds = global.deletedProductIds || new Set();

  if (!global.isDbConnected) {
    const idx = (global.adminProducts || []).findIndex((p) => p._id === targetId || p.sku === targetId);
    if (idx !== -1) {
      global.adminProducts.splice(idx, 1);
    }
    global.deletedProductIds.add(targetId);
    return res.json({ success: true, message: 'Product removed' });
  }

  let product = null;
  if (targetId.match(/^[0-9a-fA-F]{24}$/)) {
    product = await Product.findById(targetId);
  }
  if (!product) {
    product = await Product.findOne({ sku: targetId });
  }
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

  await product.deleteOne();
  global.deletedProductIds.add(targetId);
  res.json({ success: true, message: 'Product removed' });
}));

export default router;