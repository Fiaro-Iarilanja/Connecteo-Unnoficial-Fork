import { Redirect } from "expo-router";

/** Évite le flash « Unmatched Route » (ex. deep link OAuth mal matché). */
export default function NotFound() {
  return <Redirect href="/(tabs)" />;
}
