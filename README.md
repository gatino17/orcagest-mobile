# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## APK Releases

Los APK de actualizacion se generan con `powershell -ExecutionPolicy Bypass -File scripts/build-apk.ps1`
y quedan en `dist/OrcaGest-v001.apk`, `dist/OrcaGest-v002.apk`, etc.

La numeracion se configura en `app.json`:

- `expo.extra.apkRelease`: numero de entrega, empezando en 1 (archivo `v001`).
- `expo.android.versionCode`: codigo interno Android, siempre mayor al anterior.
- `expo.version`: version semantica de la aplicacion, independiente del nombre del archivo.

La entrega 001 usa versionCode 2 porque los APK previos ya utilizaban versionCode 1.
Para la entrega 002, incrementar apkRelease a 2 y versionCode a 3, y asi sucesivamente.
El script no sobrescribe entregas y verifica identificador, versionCode y firma contra
el APK anterior. Conservar las credenciales de firma locales; nunca crear otra clave
para una actualizacion ni subir las credenciales a GitHub.

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
