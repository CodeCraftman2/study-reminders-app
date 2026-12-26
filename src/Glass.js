// Background (dark green glow / pale mint) and the translucent card surface used everywhere.
import React, { createContext, useContext, useRef } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { BlurView, BlurTargetView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { DARK, LIGHT } from './theme';

export { DARK, LIGHT };
const Ctx = createContext({ target: null, c: DARK });

// Wraps the whole screen: draws the background and lets every <Glass> blur it.
export function GlassScreen({ c, children }) {
  const target = useRef(null);
  const { width, height } = useWindowDimensions();
  const big = Math.max(width, height);
  // Soft round glow: a circle whose gradient fades to transparent.
  const glow = (color, size, pos, opacity) => (
    <LinearGradient colors={[color, 'transparent']} start={{ x: 0.5, y: 0.2 }} end={{ x: 0.5, y: 1 }}
      style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, opacity, ...pos }} />
  );
  return (
    <Ctx.Provider value={{ target, c }}>
      <View style={{ flex: 1, backgroundColor: c.bg[0], overflow: 'hidden' }}>
        <BlurTargetView ref={target} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
          <LinearGradient colors={c.bg} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
          {glow(c.glow[0], big * 0.9, { top: -big * 0.45, left: -big * 0.2 }, c.dark ? 0.55 : 0.7)}
          {glow(c.glow[1], big * 0.7, { top: big * 0.3, right: -big * 0.45 }, c.dark ? 0.35 : 0.5)}
          {glow(c.glow[2], big * 0.6, { bottom: -big * 0.35, left: -big * 0.25 }, c.dark ? 0.25 : 0.45)}
        </BlurTargetView>
        {children}
      </View>
    </Ctx.Provider>
  );
}

// A translucent card. Use it like a View.
export function Glass({ style, children, intensity = 40, radius = 22 }) {
  const { target, c } = useContext(Ctx);
  return (
    <View style={[{ overflow: 'hidden', borderRadius: radius, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: c.glassBorder }, style]}>
      <BlurView intensity={intensity} tint={c.dark ? 'dark' : 'light'} blurTarget={target}
        blurMethod="dimezisBlurViewSdk31Plus" style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.glassFill }]} />
      <LinearGradient pointerEvents="none" colors={[c.sheen, 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 0.6 }} style={StyleSheet.absoluteFill} />
      {children}
    </View>
  );
}
