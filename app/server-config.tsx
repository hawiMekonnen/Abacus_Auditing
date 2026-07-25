import { Redirect } from "expo-router";

/** Legacy route — invite login is on /invite */
export default function ServerConfigScreen() {
  return <Redirect href="/invite" />;
}
