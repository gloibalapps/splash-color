# Colour Point

An Android camera app that recreates the Samsung Galaxy S5 Colour Point look. One chosen colour stays, and everything else turns black and white, with a slight contrast lift.

The main screen is a live camera preview. Tap the preview to keep that colour. A pin marks the spot. Range and strength sliders adjust the hue band and the saturation boost. The shutter saves a full-resolution filtered photo into the **Colour Point** album. Gallery import applies the same effect to an existing photo. A toggle switches between the normal colour view and the filtered view.

Filtered video recording is not included. Vision Camera can show the shader on the live preview, but it records the raw camera stream. Writing the filtered frames into a video file needs a native encoder that this build does not include.

## Effect

The shader converts each pixel to HSV and builds a mask:

`mask = clamp((range + 10 - hueDistance) / 10) × clamp((sat - 0.18) / 0.1) × clamp((val - 0.08) / 0.08)`

The kept colour is saturation-boosted, mixed with luma `0.299R + 0.587G + 0.114B`, then given contrast ×1.15 around mid-grey. Defaults are hue 100°, range ±35°, and strength 1.35.

## Run

This app uses native camera and Skia modules, so it needs a development build or the preview APK. Expo Go cannot run it.

```sh
npm install
npx expo start
```

## Android APK

The Expo project is [splash-color](https://expo.dev/accounts/globalappss-team/projects/splash-color) on the `globalappss-team` account. The EAS `preview` profile builds an installable APK:

```sh
npx eas-cli@latest build --platform android --profile preview
```

Install the APK on the phone, allow the camera and photos, then open Colour Point.
