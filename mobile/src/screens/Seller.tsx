import { locale, useT } from '../i18n';
import { useSeller } from '../hooks/useMarketplace';
import { ProfileBlock } from '../components/BlockButton';
import { ShareLink } from '../components/ShareLink';
import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { Routes } from '../navigation';
import { media } from '../api/client';
import { navigation } from '../navigation';
import { useSession } from '../session';
import { Button, Page, Initial, s, State } from '../components/ui';
import { Products, Pagination } from '../components/Products';
import { ReviewRow } from '../components/Reviews';

export default function Seller({ route }: NativeStackScreenProps<Routes, 'Seller'>) {
  const t = useT();
  const { user } = useSession();
  const { id } = route.params;
  const [page, change] = useState(1);
  const { data, error, refresh, ratings } = useSeller(id, page);
  const profile = data?.sellerProfile;
  return (
    <Page back title={t('Seller profile')}>
      {!data ? (
        <State error={error} refresh={refresh} />
      ) : !profile ? (
        <Text style={s.body}>{t('This profile is unavailable.')}</Text>
      ) : (
        <>
          <View style={s.row}>
            {profile.avatar ? (
              <Image source={{ uri: media(profile.avatar, 'avatars') }} style={s.avatar} />
            ) : (
              <Initial name={profile.name} />
            )}
            <View style={[s.grow, s.fieldGroup]}>
              <ShareLink kind="seller" id={id} title={profile.name}>
                <Text style={[s.heading, s.grow]}>{profile.name}</Text>
              </ShareLink>
              <Text style={s.muted}>
                {t('Member since')}{' '}
                {new Date(profile.joined).toLocaleDateString(locale(), {
                  month: 'short',
                  year: 'numeric',
                })}
              </Text>
            </View>
          </View>
          {!!profile.bio && <Text style={s.body}>{profile.bio}</Text>}
          <Text style={s.link}>
            {profile.active} {t('active ·')} {profile.sold} {t('sold')}
            {ratings.data?.average ? ' · ★ ' + ratings.data.average.toFixed(1) : ''}
          </Text>
          {user?.id !== id && (
            <View style={s.choices}>
              <Button
                label={t('Report member')}
                kind="plain"
                onPress={() => navigation.navigate('Report', { userId: id, title: profile.name })}
              />
              {user && <ProfileBlock key={user.id + '-' + id} id={id} name={profile.name} />}
            </View>
          )}
          <View style={s.section}>
            <Text style={s.heading}>{t('Active listings')}</Text>
          </View>
          {data.items.length ? (
            <Products editorial={data.items.length === 1} items={data.items} />
          ) : (
            <Text style={s.muted}>{t('No active listings.')}</Text>
          )}
          <Pagination page={data.page} pages={data.pages} change={change} />
          <View style={s.line} />
          {!ratings.data ? (
            <State error={ratings.error} refresh={ratings.refresh} />
          ) : (
            <>
              <Text style={s.heading}>
                {t('Reviews (')}
                {ratings.data.count})
              </Text>
              {!ratings.data.count && <Text style={s.muted}>{t('No reviews yet.')}</Text>}
              {ratings.data.recent.map((r, i) => (
                <ReviewRow key={i} review={r} title={r.reviewer} />
              ))}
            </>
          )}
        </>
      )}
    </Page>
  );
}
