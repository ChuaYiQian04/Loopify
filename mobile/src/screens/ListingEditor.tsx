import { useState } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { ImagePlus, X, Check, ChevronDown } from 'lucide-react-native';
import { Page, Button, Field, State, IconButton, s, color } from '../components/ui';
import { OwnerPhoto } from '../components/OwnerPhoto';
import { request } from '../api';
import { accountError, stale } from '../account';
import { useResource } from '../session';
import { photoForm, pickPhotos, type Upload } from '../photos';
import { conditions, validAmount, type OwnedListing, type Category } from '../selling';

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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={choose}
      style={({ pressed }) => [s.row, styles.choice, selected && s.selected, pressed && s.pressed]}
    >
      {selected && <Check size={16} color={color.green} />}
      <Text style={selected ? s.link : s.body}>{label}</Text>
    </Pressable>
  );
}

type Props = { item?: OwnedListing; done: (message?: string) => void };
export default function ListingEditor({ item, done }: Props) {
  const draft = !item || item.status === 'DRAFT';
  const { data: categories, error: loadError, refresh } = useResource<Category[]>('/categories');
  const [categoryId, select] = useState(item?.categoryId);
  const [expanded, expand] = useState(false);
  const [condition, setCondition] = useState(item?.condition ?? '');
  const [title, setTitle] = useState(item?.title ?? '');
  const [description, describe] = useState(item?.description ?? '');
  const [price, setPrice] = useState(item?.price.toFixed(2) ?? '');
  const [city, setCity] = useState(item?.city ?? '');
  const [region, setRegion] = useState(item?.stateRegion ?? '');
  const [pickup, setPickup] = useState(item?.pickup ?? true);
  const [courier, setCourier] = useState(item?.courier ?? false);
  const [fee, setFee] = useState(item?.courierFee.toFixed(2) ?? '0');
  const [photos, setPhotos] = useState<(Upload | string)[]>(item?.images ?? []);
  const [error, report] = useState('');
  const [photoError, reportPhoto] = useState('');
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const category = categories?.find((c) => c.id === categoryId);
  const unavailable = !draft && !category;
  async function addPhotos() {
    reportPhoto('');
    try {
      const added = await pickPhotos(6 - photos.length, 1920);
      if (added.length) setPhotos((current) => [...current, ...added].slice(0, 6));
    } catch (e) {
      reportPhoto(e instanceof Error ? e.message : 'Could not open your photos.');
    }
  }
  async function submit(status: 'DRAFT' | 'ACTIVE' | 'INACTIVE') {
    if (busy || conflict) return;
    if (!title.trim() || !description.trim()) return report('Enter a title and description.');
    if (!category && status !== 'INACTIVE') return report('Choose an available category.');
    if (!condition) return report('Choose the item condition.');
    if (!validAmount(price) || Number(price) <= 0)
      return report('Enter a positive price with up to two decimal places.');
    if (!city.trim() || !region.trim()) return report('Enter your city and state or region.');
    if (!pickup && !courier) return report('Choose self-pickup, courier or both.');
    if (courier && !validAmount(fee))
      return report('Enter a courier fee of zero or more with up to two decimal places.');
    if (status === 'ACTIVE' && !photos.length)
      return report('Add a cover photo before publishing.');
    setBusy(true);
    report('');
    try {
      const form = await photoForm(
        'listing',
        {
          title: title.trim(),
          description: description.trim(),
          categoryId,
          condition,
          price: Number(price),
          city: city.trim(),
          stateRegion: region.trim(),
          pickup,
          courier,
          courierFee: courier ? Number(fee) : 0,
          status,
          version: item?.version ?? 0,
          retained: photos.filter((p) => typeof p === 'string'),
        },
        photos.filter((p) => typeof p !== 'string'),
      );
      await request(item ? '/listings/' + item.id : '/listings', item ? 'PUT' : 'POST', form);
      done(
        status === 'DRAFT'
          ? 'Draft saved.'
          : status === 'ACTIVE' && item?.status !== 'ACTIVE'
          ? 'Listing published.'
          : status === 'INACTIVE' && item?.status === 'ACTIVE'
          ? 'Listing paused.'
          : 'Changes saved.',
      );
    } catch (e) {
      report(accountError(e));
      setConflict(stale(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page
      back
      title={item ? 'Edit listing' : 'Sell an item'}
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
              <Text style={[s.heading, s.grow]}>Photos · {photos.length}/6</Text>
              {photos.length < 6 && (
                <Button
                  compact
                  label="Add photos"
                  kind="secondary"
                  icon={ImagePlus}
                  disabled={busy}
                  onPress={addPhotos}
                />
              )}
            </View>
            <Text style={s.muted}>
              The first photo is your cover. Use JPEG or PNG, up to 5 MB each.
            </Text>
            {!!photos.length && (
              <ScrollView horizontal contentContainerStyle={s.row}>
                {photos.map((photo, i) => (
                  <View style={styles.caption} key={typeof photo === 'string' ? photo : i}>
                    <OwnerPhoto photo={photo} label={'Listing photo ' + (i + 1)} />
                    <Text style={s.muted}>{i === 0 ? 'Cover' : i + 1}</Text>
                    <IconButton
                      label={'Remove photo ' + (i + 1)}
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
                {photoError}
              </Text>
            )}
          </View>
          <View style={s.section}>
            <Text style={s.heading}>Item details</Text>
          </View>
          <Field
            label="Title"
            value={title}
            maxLength={160}
            onChangeText={setTitle}
            placeholder="What are you selling?"
          />
          <Field
            label="Description"
            multiline
            maxLength={5000}
            value={description}
            onChangeText={describe}
            placeholder="Include size, wear and any defects"
          />
          <View style={s.group}>
            <Text style={s.sectionLabel}>Category</Text>
            {draft ? (
              <>
                <Button
                  label={category?.name ?? 'Choose a category'}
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
                {category?.name ?? 'Unavailable category'} · Locked after publication
              </Text>
            )}
          </View>
          <View style={s.group}>
            <Text style={s.sectionLabel}>Condition</Text>
            <View style={styles.wrap}>
              {Object.entries(conditions).map(([key, label]) => (
                <Choice
                  key={key}
                  label={label}
                  selected={condition === key}
                  choose={() => setCondition(key)}
                />
              ))}
            </View>
          </View>
          <Field
            label="Price (RM)"
            keyboardType="decimal-pad"
            value={price}
            onChangeText={setPrice}
            placeholder="0.00"
          />
          <View style={s.line} />
          <Text style={s.heading}>Location and delivery</Text>
          <Field label="City" maxLength={100} value={city} onChangeText={setCity} />
          <Field label="State or region" maxLength={100} value={region} onChangeText={setRegion} />
          <View style={styles.wrap}>
            <Choice label="Self-pickup" selected={pickup} choose={() => setPickup(!pickup)} />
            <Choice label="Courier" selected={courier} choose={() => setCourier(!courier)} />
          </View>
          {courier && (
            <Field
              label="Courier fee (RM)"
              keyboardType="decimal-pad"
              value={fee}
              onChangeText={setFee}
            />
          )}
          {(item?.hidden || unavailable) && (
            <Text style={s.muted}>
              {item?.hidden ? 'Hidden by a moderator.' : 'This category is unavailable.'} You cannot
              publish this listing.
            </Text>
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={s.error}>
              {error}
            </Text>
          )}
          {conflict ? (
            <Button label="Reload my listings" onPress={() => done()} />
          ) : (
            <View style={s.group}>
              {!unavailable && !item?.hidden && (
                <Button
                  label={item?.status === 'ACTIVE' ? 'Save changes' : 'Publish'}
                  onPress={() => submit('ACTIVE')}
                  disabled={busy}
                />
              )}
              <Button
                kind="secondary"
                label={
                  draft ? 'Save draft' : item.status === 'ACTIVE' ? 'Pause listing' : 'Save changes'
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
