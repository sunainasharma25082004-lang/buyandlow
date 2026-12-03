import React, { useEffect, useMemo, useState } from 'react';
import { Image, ImageStyle } from 'expo-image';
import { Platform, StyleProp, StyleSheet, View } from 'react-native';
import { resolveMediaUrl } from '../config/api';
import { PLACEHOLDER_PRODUCT } from '../constants/images';
import Skeleton from './ui/Skeleton';

type Props = {
  uri?: string | null;
  style?: StyleProp<ImageStyle>;
  contentFit?: 'cover' | 'contain' | 'fill';
  fallback?: string;
};

export default function RemoteImage({
  uri,
  style,
  contentFit = 'cover',
  fallback = PLACEHOLDER_PRODUCT,
}: Props) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const primaryUri = useMemo(
    () => resolveMediaUrl(uri) || fallback,
    [uri, fallback],
  );
  const displayUri = failed ? fallback : primaryUri;

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [uri]);

  const handleLoad = () => {
    setLoaded(true);
  };

  const handleError = () => {
    if (!failed) {
      setFailed(true);
      setLoaded(false);
      return;
    }
    setLoaded(true);
  };

  const isWeb = Platform.OS === 'web';

  return (
    <View style={[styles.wrap, style]} pointerEvents="none">
      {!isWeb && !loaded ? (
        <Skeleton borderRadius={0} style={StyleSheet.absoluteFillObject} />
      ) : null}
      <Image
        key={displayUri}
        source={{ uri: displayUri }}
        style={[
          StyleSheet.absoluteFillObject,
          !isWeb && !loaded ? styles.hidden : styles.visible,
        ]}
        contentFit={contentFit}
        transition={isWeb ? undefined : 200}
        onLoad={handleLoad}
        onError={handleError}
        recyclingKey={displayUri}
        {...(isWeb ? { referrerPolicy: 'no-referrer' as const } : {})}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  visible: {
    opacity: 1,
  },
  hidden: {
    opacity: 0,
  },
});