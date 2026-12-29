import { ProfileBlock } from '../components/BlockButton';
import { ShareLink } from '../components/ShareLink';
import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { Routes } from '../navigation';
import { media, type Catalogue } from '../api';
import { navigation } from '../navigation';
import { useResource, useSession } from '../session';
import type { Review } from '../purchase';
import { Button, Page, Initial, s, State } from '../components/ui';
import { Products, Pagination } from '../components/Products';
import { ReviewRow } from '../components/Reviews';

type Profile = {
  name: string;
  avatar: string | null;
  bio: string | null;
  joined: string;
  active: number;
  sold: number;
};
type Ratings = { count: number; average: number | null; recent: (Review & { reviewer: string })[] };

export default function Seller({ route }: NativeStackScreenProps<Routes, 'Seller'>) {
  const { user } = useSession();
  const { id } = route.params;
  const [page, change] = useState(1);
  const { data, error, refresh } = useResource<Catalogue & { sellerProfile: Profile | null }>(
    '/listings?seller=' + id + '&page=' + page,
  );
  const ratings = useResource<Ratings>('/reviews/' + id);
  const profile = data?.sellerProfile;
  return (
    <Page back title="Seller profile">
      {!data ? (
        <State error={error} refresh={refresh} />
      ) : !profile ? (
        <Text style={s.body}>This profile is unavailable.</Text>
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
                Member since{' '}
                {new Date(profile.joined).toLocaleDateString('en-MY', {
                  month: 'short',
                  year: 'numeric',
                })}
              </Text>
            </View>
          </View>
          {!!profile.bio && <Text style={s.body}>{profile.bio}</Text>}
          <Text style={s.link}>
            {profile.active} active · {profile.sold} sold
            {ratings.data?.average ? ' · ★ ' + ratings.data.average.toFixed(1) : ''}
          </Text>
          {user?.id !== id && (
            <View style={s.choices}>
              <Button
                label="Report member"
                kind="plain"
                onPress={() => navigation.navigate('Report', { userId: id, title: profile.name })}
              />
              {user && <ProfileBlock key={user.id + '-' + id} id={id} name={profile.name} />}
            </View>
          )}
          <View style={s.section}>
            <Text style={s.heading}>Active listings</Text>
          </View>
          {data.items.length ? (
            <Products editorial={data.items.length === 1} items={data.items} refresh={refresh} />
          ) : (
            <Text style={s.muted}>No active listings.</Text>
          )}
          <Pagination page={data.page} pages={data.pages} change={change} />
          <View style={s.line} />
          {!ratings.data ? (
            <State error={ratings.error} refresh={ratings.refresh} />
          ) : (
            <>
              <Text style={s.heading}>Reviews ({ratings.data.count})</Text>
              {!ratings.data.count && <Text style={s.muted}>No reviews yet.</Text>}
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
