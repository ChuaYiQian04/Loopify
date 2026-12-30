import { useT } from '../i18n';
import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react-native';
import { Photo, IconButton, color, s } from './ui';

const styles = StyleSheet.create({
  edge: { borderRadius: 0 },
  stage: { marginHorizontal: -18, marginTop: -14, backgroundColor: color.sand },

  expand: {
    position: 'absolute',
    bottom: 12,
    right: 14,
    backgroundColor: color.paper,
    borderRadius: 24,
  },
  viewer: { flex: 1, backgroundColor: color.paper, justifyContent: 'center' },
  toolbar: { paddingHorizontal: 14, minHeight: 54 },
  count: { paddingHorizontal: 8 },
  thumbnails: { gap: 8 },
  full: {
    borderRadius: 0,
    width: '100%',
    height: '100%',
    aspectRatio: undefined,
    backgroundColor: color.paper,
  },
});
export function Gallery({
  images,
  cover,
  title,
}: {
  images?: string[];
  cover: string | null;
  title: string;
}) {
  const t = useT();
  const photos = images?.length ? images : [cover];
  const [index, setIndex] = useState(0);
  const current = Math.max(0, Math.min(index, photos.length - 1));
  const [open, setOpen] = useState(false);
  const [width, measure] = useState(0);
  const carousel = useRef<React.ComponentRef<typeof ScrollView>>(null);
  function show(i: number) {
    setIndex(i);
    carousel.current?.scrollTo({ x: i * width, animated: false });
  }
  return (
    <View style={s.compact}>
      <View style={styles.stage} onLayout={(event) => measure(event.nativeEvent.layout.width)}>
        {width > 0 && (
          <ScrollView
            key={width}
            ref={carousel}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onContentSizeChange={() => show(current)}
            onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
            onScroll={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
            scrollEventThrottle={80}
          >
            {photos.map((image, i) => (
              <Pressable
                key={image ?? i}
                accessibilityRole="button"
                disabled={!image}
                accessibilityLabel={t('Enlarge photo ') + (i + 1)}
                onPress={() => {
                  show(i);
                  setOpen(true);
                }}
              >
                <Photo image={image} title={title} style={{ width, ...styles.edge }} />
              </Pressable>
            ))}
          </ScrollView>
        )}
        {!!photos[current] && (
          <View pointerEvents="none" style={[s.icon, styles.expand]}>
            <Expand size={17} color={color.ink} />
          </View>
        )}
      </View>
      {photos.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.thumbnails}
        >
          {photos.map((image, i) => (
            <Pressable
              key={image ?? i}
              accessibilityRole="button"
              accessibilityState={{ selected: i === current }}
              accessibilityLabel={t('View photo ') + (i + 1)}
              onPress={() => show(i)}
            >
              <Photo
                title={title}
                image={image}
                style={current === i ? s.selectedPhoto : s.thumbnail}
              />
            </Pressable>
          ))}
        </ScrollView>
      )}
      <Modal visible={open} onRequestClose={() => setOpen(false)} animationType="fade">
        <SafeAreaView style={styles.viewer}>
          <View style={[styles.toolbar, s.between]}>
            <Text style={[s.strong, s.grow]} numberOfLines={1}>
              {title}
            </Text>
            <IconButton label={t('Close photo')} icon={X} onPress={() => setOpen(false)} />
          </View>
          <View style={s.grow}>
            <Photo title={title} image={photos[current]} fit="contain" style={styles.full} />
          </View>
          <View style={[styles.toolbar, s.center, s.row]}>
            {photos.length > 1 && (
              <IconButton
                label={t('Previous photo')}
                icon={ChevronLeft}
                disabled={!current}
                onPress={() => show(current - 1)}
              />
            )}
            <Text style={[styles.count, s.muted]}>
              {current + 1} / {photos.length}
            </Text>
            {photos.length > 1 && (
              <IconButton
                label={t('Next photo')}
                icon={ChevronRight}
                disabled={current === photos.length - 1}
                onPress={() => show(current + 1)}
              />
            )}
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}
