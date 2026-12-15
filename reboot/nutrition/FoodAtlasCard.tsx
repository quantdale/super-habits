import React, { useMemo, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  CUISINE_FILTERS,
  DIETARY_FILTERS,
  FOOD_ATLAS,
  getFoodIconUri,
  searchFoodAtlas,
  type CuisineCategory,
  type DietaryTag,
  type FoodAtlasItem,
} from '@/reboot/nutrition/foodAtlas';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, useWorldTheme } from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { KickerLabel, TactileCard } from '@/reboot/components/TactileKit';

const ICON_COASTER_BG = '#F5F0E6';

export function FoodIconTile({
  foodId,
  name,
  size = 64,
  radius = 16,
}: {
  foodId: string | null | undefined;
  name: string;
  size?: number;
  radius?: number;
}) {
  const { palette } = useWorldTheme();
  const [failed, setFailed] = useState(false);

  const uri = foodId ? getFoodIconUri(foodId) : null;
  const canRender = uri !== null && !failed && Platform.OS === 'web';

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: ICON_COASTER_BG,
        borderWidth: 1,
        borderColor: palette.isDark ? 'rgba(255, 240, 214, 0.22)' : 'rgba(27, 25, 36, 0.08)',
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {canRender ? (
        <Image
          source={{ uri }}
          accessibilityLabel={name}
          resizeMode="cover"
          onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%' }}
        />
      ) : (
        <Ionicons name="restaurant-outline" size={Math.round(size * 0.42)} color="#DF563B" />
      )}
    </View>
  );
}

export function FoodAtlasBrowser({
  onQuickPlate,
  onCustomizeDish,
}: {
  onQuickPlate: (item: FoodAtlasItem) => void;
  onCustomizeDish: (item: FoodAtlasItem) => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound } = useRebootFX();
  const { width } = useWindowDimensions();
  const isWide = width >= 980;
  const isMed = width >= 620;

  const [query, setQuery] = useState('');
  const [cuisine, setCuisine] = useState<'all' | CuisineCategory>('all');
  const [dietary, setDietary] = useState<DietaryTag | null>(null);
  const [dietOpen, setDietOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const results = useMemo(
    () => searchFoodAtlas({ query, cuisine, dietary }),
    [query, cuisine, dietary],
  );

  const isFiltering = query.trim().length > 0 || cuisine !== 'all' || dietary !== null;
  const visibleLimit = isFiltering || showAll ? results.length : 12;
  const visibleItems = results.slice(0, visibleLimit);

  const cardWidth = isWide ? '31.8%' : isMed ? '48.2%' : '48%';

  return (
    <TactileCard variant="raised" style={{ padding: isMed ? 20 : 14, gap: 14 }}>
      {/* HEADER */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <View>
          <KickerLabel color={palette.coral}>
            WORLD FOOD ATLAS · {FOOD_ATLAS.length} LOW-POLY DISHES
          </KickerLabel>
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: 22,
              color: palette.ink,
              marginTop: 2,
              letterSpacing: -0.3,
            }}
          >
            Visual Global Pantry
          </Text>
        </View>

        <Text
          style={{
            fontFamily: MONO_FONT,
            fontWeight: '700',
            fontSize: 11,
            color: palette.inkMuted,
          }}
        >
          Approx. per serving · tap to plate · pencil to edit
        </Text>
      </View>

      {/* SEARCH INPUT + PROGRESSIVE DIET FILTER TOGGLE */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: palette.surfaceSubtle,
            borderRadius: 14,
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderWidth: 1.5,
            borderColor: query.trim() ? palette.amber : palette.border,
          }}
        >
          <Ionicons name="search" size={17} color={palette.inkMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search 90 world foods (adobo, ramen, khachapuri, boba, vegan)..."
            placeholderTextColor={palette.inkMuted}
            style={{
              flex: 1,
              fontFamily: SANS_FONT,
              fontWeight: '700',
              fontSize: 14,
              color: palette.ink,
            }}
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => setQuery('')}
              accessibilityLabel="Clear food search"
              style={Platform.OS === 'web' ? { cursor: 'pointer' } : null}
            >
              <Ionicons name="close-circle" size={18} color={palette.inkMuted} />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={() => {
            playSound('tick');
            setDietOpen((v) => !v);
          }}
          style={[
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 13,
              paddingVertical: 11,
              borderRadius: 14,
              backgroundColor: dietary || dietOpen ? palette.greenSoft : palette.surfaceSubtle,
              borderWidth: 1.5,
              borderColor: dietary || dietOpen ? palette.green : palette.border,
            },
            Platform.OS === 'web' ? { cursor: 'pointer' } : null,
          ]}
        >
          <Ionicons
            name="options-outline"
            size={16}
            color={dietary || dietOpen ? palette.greenDeep : palette.inkSoft}
          />
          <Text
            style={{
              fontFamily: SANS_FONT,
              fontWeight: '800',
              fontSize: 12.5,
              color: dietary || dietOpen ? palette.greenDeep : palette.inkSoft,
            }}
          >
            {dietary ?? 'Diet'}
          </Text>
        </Pressable>
      </View>

      {/* SINGLE HORIZONTAL CUISINE STRIP (no 3-row pill wall!) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 6, paddingBottom: 2 }}
      >
        {CUISINE_FILTERS.map((c) => {
          const active = cuisine === c.id;
          return (
            <Pressable
              key={c.id}
              onPress={() => {
                playSound('tick');
                setCuisine(c.id);
              }}
              style={[
                {
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 99,
                  backgroundColor: active ? c.color : palette.surfaceSubtle,
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '800',
                  fontSize: 12,
                  color: active ? '#FFFFFF' : palette.inkSoft,
                }}
              >
                {c.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* PROGRESSIVE DIETARY FILTER DRAWER */}
      {dietOpen || dietary ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          {DIETARY_FILTERS.map((tag) => {
            const active = dietary === tag;
            return (
              <Pressable
                key={tag}
                onPress={() => {
                  playSound('tick');
                  setDietary((prev) => (prev === tag ? null : tag));
                }}
                style={[
                  {
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 99,
                    backgroundColor: active ? palette.greenSoft : palette.surfaceSubtle,
                    borderWidth: 1,
                    borderColor: active ? palette.green : 'transparent',
                  },
                  Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                ]}
              >
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '700',
                    fontSize: 11.5,
                    color: active ? palette.greenDeep : palette.inkSoft,
                  }}
                >
                  {tag}
                </Text>
              </Pressable>
            );
          })}
          {isFiltering ? (
            <Pressable
              onPress={() => {
                playSound('tap');
                setQuery('');
                setCuisine('all');
                setDietary(null);
              }}
              style={[
                { paddingHorizontal: 8, paddingVertical: 5 },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '800',
                  fontSize: 11.5,
                  color: palette.coral,
                }}
              >
                Reset ({results.length})
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* VISUAL FOOD ICON GRID */}
      {results.length === 0 ? (
        <View style={{ paddingVertical: 28, alignItems: 'center', gap: 6 }}>
          <Ionicons name="search-outline" size={26} color={palette.inkMuted} />
          <Text
            style={{
              fontFamily: SANS_FONT,
              fontWeight: '700',
              fontSize: 14,
              color: palette.inkSoft,
            }}
          >
            No dishes match “{query}” with current filters.
          </Text>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 11 }}>
          {visibleItems.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => onQuickPlate(item)}
              style={[
                {
                  width: cardWidth,
                  minWidth: 136,
                  padding: isMed ? 12 : 10,
                  borderRadius: 18,
                  backgroundColor: palette.surfaceSubtle,
                  borderWidth: 1.5,
                  borderColor: palette.border,
                  borderBottomWidth: 3.5,
                  borderBottomColor: palette.lipNeutral,
                  justifyContent: 'space-between',
                  gap: 9,
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              {/* TOP ROW: LOW-POLY ICON + REGION BADGE + CUSTOMIZE BUTTON */}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <FoodIconTile foodId={item.id} name={item.name} size={68} radius={15} />

                <View
                  style={{
                    flex: 1,
                    alignItems: 'flex-end',
                    justifyContent: 'space-between',
                    gap: 6,
                  }}
                >
                  <View
                    style={{
                      paddingHorizontal: 7,
                      paddingVertical: 2,
                      borderRadius: 99,
                      backgroundColor: `${item.accent}1E`,
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '800',
                        fontSize: 9.5,
                        color: item.accent,
                      }}
                    >
                      {item.region}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation?.();
                        playSound('tap');
                        onCustomizeDish(item);
                      }}
                      accessibilityLabel={`Customize ${item.name}`}
                      style={[
                        {
                          width: 26,
                          height: 26,
                          borderRadius: 99,
                          backgroundColor: palette.surfaceRaised,
                          borderWidth: 1,
                          borderColor: palette.borderStrong,
                          alignItems: 'center',
                          justifyContent: 'center',
                        },
                        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                      ]}
                    >
                      <Ionicons name="create-outline" size={13} color={palette.inkSoft} />
                    </Pressable>
                    <View
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: 99,
                        backgroundColor: item.accent,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons name="add" size={16} color="#FFFFFF" />
                    </View>
                  </View>
                </View>
              </View>

              {/* DISH NAME & MACROS */}
              <View style={{ gap: 2 }}>
                <Text
                  numberOfLines={2}
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: 13.5,
                    lineHeight: 17,
                    color: palette.ink,
                  }}
                >
                  {item.name}
                </Text>
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '700',
                    fontSize: 10.5,
                    color: palette.inkMuted,
                  }}
                >
                  {item.calories} kcal · P{item.protein} C{item.carbs} F{item.fats}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}

      {/* EXPAND / COLLAPSE FULL 90-DISH COLLECTION */}
      {!isFiltering && results.length > 12 ? (
        <Pressable
          onPress={() => {
            playSound('pop');
            setShowAll((v) => !v);
          }}
          style={[
            {
              alignSelf: 'center',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 18,
              paddingVertical: 10,
              borderRadius: 99,
              backgroundColor: palette.surfaceSubtle,
              borderWidth: 1.5,
              borderColor: palette.borderStrong,
            },
            Platform.OS === 'web' ? { cursor: 'pointer' } : null,
          ]}
        >
          <Ionicons
            name={showAll ? 'chevron-up' : 'grid-outline'}
            size={15}
            color={palette.coral}
          />
          <Text
            style={{ fontFamily: SANS_FONT, fontWeight: '800', fontSize: 13, color: palette.ink }}
          >
            {showAll ? 'Show Compact View (12)' : `Browse All ${results.length} Global Food Icons`}
          </Text>
        </Pressable>
      ) : null}
    </TactileCard>
  );
}
