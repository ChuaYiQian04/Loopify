import { useT } from '../i18n';
import { useListingForm } from '../hooks/useListingForm';
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { ImagePlus, X, Check, ChevronDown } from 'lucide-react-native';
import { Page, Button, Field, State, IconButton, s, color } from '../components/ui';
import { OwnerPhoto } from '../components/OwnerPhoto';

import { conditions, type OwnedListing } from '../selling';

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    minHeight: 44,
    paddingHorizontal: 13,
    borderRadius: 22,
    borderColor: color.line,
    borderWidth: 1,
  },
  caption: { alignItems: 'center' },
});

function Choice({
  label,
  selected,
  choose,
}: {
  label: string;
  selected: boolean;
  choose: () => void;
}) {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={choose}
      style={({ pressed }) => [s.row, styles.choice, selected && s.selected, pressed && s.pressed]}
    >
      {selected && <Check size={16} color={color.green} />}
      <Text style={selected ? s.link : s.body}>{t(label)}</Text>
    </Pressable>
  );
}

type Props = { item?: OwnedListing; done: (message?: string) => void };
export default function ListingEditor({ item, done }: Props) {
  const t = useT();
  const {
    draft,
    categories,
    loadError,
    refresh,
    categoryId,
    select,
    expanded,
    expand,
    condition,
    setCondition,
    title,
    setTitle,
    description,
    describe,
    price,
    setPrice,
    city,
    setCity,
    region,
    setRegion,
    pickup,
    setPickup,
    courier,
    setCourier,
    fee,
    setFee,
    photos,
    setPhotos,
    error,
    photoError,
    busy,
    conflict,
    category,
    unavailable,
    addPhotos,
    submit,
  } = useListingForm(item, done);
  return (
    <Page
      back
      title={item ? t('Edit listing') : t('Sell an item')}
      onBack={() => {
        if (!busy) done();
      }}
    >
      {!categories ? (
        <State error={loadError} refresh={refresh} />
      ) : (
        <>
          <View style={s.group}>
            <View style={s.between}>
              <Text style={[s.heading, s.grow]}>
                {t('Photos ·')} {photos.length}/6
              </Text>
              {photos.length < 6 && (
                <Button
                  compact
                  label={t('Add photos')}
                  kind="secondary"
                  icon={ImagePlus}
                  disabled={busy}
                  onPress={addPhotos}
                />
              )}
            </View>
            <Text style={s.muted}>
              {t('The first photo is your cover. Use JPEG or PNG, up to 5 MB each.')}
            </Text>
            {!!photos.length && (
              <ScrollView horizontal contentContainerStyle={s.row}>
                {photos.map((photo, i) => (
                  <View style={styles.caption} key={typeof photo === 'string' ? photo : i}>
                    <OwnerPhoto photo={photo} label={t('Listing photo ') + (i + 1)} />
                    <Text style={s.muted}>{i === 0 ? t('Cover') : i + 1}</Text>
                    <IconButton
                      label={t('Remove photo ') + (i + 1)}
                      icon={X}
                      disabled={busy}
                      onPress={() => setPhotos(photos.filter((_, n) => n !== i))}
                    />
                  </View>
                ))}
              </ScrollView>
            )}
            {!!photoError && (
              <Text style={s.error} accessibilityRole="alert">
                {t(photoError)}
              </Text>
            )}
          </View>
          <View style={s.section}>
            <Text style={s.heading}>{t('Item details')}</Text>
          </View>
          <Field
            label={t('Title')}
            value={title}
            maxLength={160}
            onChangeText={setTitle}
            placeholder={t('What are you selling?')}
          />
          <Field
            label={t('Description')}
            multiline
            maxLength={5000}
            value={description}
            onChangeText={describe}
            placeholder={t('Include size, wear and any defects')}
          />
          <View style={s.group}>
            <Text style={s.sectionLabel}>{t('Category')}</Text>
            {draft ? (
              <>
                <Button
                  label={category?.name ?? t('Choose a category')}
                  icon={ChevronDown}
                  kind="secondary"
                  onPress={() => expand(!expanded)}
                />
                {expanded &&
                  categories
                    .filter((c) => !c.parentId)
                    .map((parent) => (
                      <View key={parent.id} style={styles.wrap}>
                        {[parent, ...categories.filter((c) => c.parentId === parent.id)].map(
                          (c) => (
                            <Choice
                              key={c.id}
                              label={c.name}
                              selected={categoryId === c.id}
                              choose={() => {
                                select(c.id);
                                expand(false);
                              }}
                            />
                          ),
                        )}
                      </View>
                    ))}
              </>
            ) : (
              <Text style={s.muted}>
                {category?.name ?? t('Unavailable category')} {t('· Locked after publication')}
              </Text>
            )}
          </View>
          <View style={s.group}>
            <Text style={s.sectionLabel}>{t('Condition')}</Text>
            <View style={styles.wrap}>
              {Object.entries(conditions).map(([key, label]) => (
                <Choice
                  key={key}
                  label={t(label)}
                  selected={condition === key}
                  choose={() => setCondition(key)}
                />
              ))}
            </View>
          </View>
          <Field
            label={t('Price (RM)')}
            keyboardType="decimal-pad"
            value={price}
            onChangeText={setPrice}
            placeholder="0.00"
          />
          <View style={s.line} />
          <Text style={s.heading}>{t('Location and delivery')}</Text>
          <Field label={t('City')} maxLength={100} value={city} onChangeText={setCity} />
          <Field
            label={t('State or region')}
            maxLength={100}
            value={region}
            onChangeText={setRegion}
          />
          <View style={styles.wrap}>
            <Choice label={t('Self-pickup')} selected={pickup} choose={() => setPickup(!pickup)} />
            <Choice label={t('Courier')} selected={courier} choose={() => setCourier(!courier)} />
          </View>
          {courier && (
            <Field
              label={t('Courier fee (RM)')}
              keyboardType="decimal-pad"
              value={fee}
              onChangeText={setFee}
            />
          )}
          {(item?.hidden || unavailable) && (
            <Text style={s.muted}>
              {item?.hidden ? t('Hidden by a moderator.') : t('This category is unavailable.')}{' '}
              {t('You cannot publish this listing.')}
            </Text>
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={s.error}>
              {t(error)}
            </Text>
          )}
          {conflict ? (
            <Button label={t('Reload my listings')} onPress={() => done()} />
          ) : (
            <View style={s.group}>
              {!unavailable && !item?.hidden && (
                <Button
                  label={item?.status === 'ACTIVE' ? t('Save changes') : t('Publish')}
                  onPress={() => submit('ACTIVE')}
                  disabled={busy}
                />
              )}
              <Button
                kind="secondary"
                label={
                  draft
                    ? t('Save draft')
                    : item?.status === 'ACTIVE'
                    ? t('Pause listing')
                    : t('Save changes')
                }
                disabled={busy}
                onPress={() => submit(draft ? 'DRAFT' : 'INACTIVE')}
              />
            </View>
          )}
        </>
      )}
    </Page>
  );
}
