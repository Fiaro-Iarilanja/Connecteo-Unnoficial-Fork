# CONNECTEO · Fusion

Application mobile et web construite avec Expo Router.

Cette version rassemble la cartographie et les services Supabase, l’authentification SSO, le suivi de localisation et les alertes de la variante SSO, ainsi que l’assistant IA et les écrans de mode réduit des autres variantes.

## Mode réduit

Lorsque la connexion Internet est perdue, la messagerie utilise sa file locale de synchronisation, la position GPS reste disponible, et la carte ainsi que l’assistant IA indiquent qu’ils nécessitent Internet. Le transport LoRa matériel n’est pas implémenté : les messages et alertes hors ligne ne sont pas transmis par radio ni envoyés aux secours.

## Assistant IA

Copiez `.env.example` vers `.env` et configurez `EXPO_PUBLIC_GEMINI_API_KEY` et/ou `EXPO_PUBLIC_OPENAI_API_KEY`. Sans clé, l’assistant utilise son moteur local de secours.

## Tests ciblés

```bash
npm run test:lora
```

## Dependencies

```bash
sudo apt install openjdk-17-jdk
sudo apt install ninja-build
## In the project folder
npm install
npx expo install @maplibre/maplibre-react-native
npx expo install expo-location
npx expo install react-native-reanimated react-native-gesture-handler
npx expo install expo-font
npx expo install react-native-google-places-textinput
npx expo install expo-blur
npx expo install @gorhom/bottom-sheet
npx expo install react-native-star-rating-widget
```

## Add ANDROID_HOME to PATH

```bash
echo 'export ANDROID_HOME=~/Android/Sdk' >> ~/.bashrc ## By default
echo 'export PATH=$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME' >> ~/.bashrc
source ~/.bashrc
```

## Make OpenJdk Permanent for your shell

```bash
echo 'export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64' >> ~/.bashrc
echo 'export PATH="$JAVA_HOME/bin:$PATH"' >> ~/.bashrc
source ~/.bashrc
```
## Know flaws

- White screen

```bash
sudo ufw allow 8081/tcp
```


```bash
npm install
npm run android
```

L’écran d’accueil se trouve dans `src/app/(tabs)/index.tsx`.
