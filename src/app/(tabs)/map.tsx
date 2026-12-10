import { OfflineFeatureNotice } from "../../components/OfflineFeatureNotice";
import { TabScreen } from "../../components/TabScreen";
import { useNetwork } from "../../context/NetworkContext";
import { MapScreen } from "../../screens/MapScreen";

export default function MapRoute() {
  const { isConnected } = useNetwork();
  return (
    <TabScreen fullBleed>
      {isConnected ? <MapScreen /> : <OfflineFeatureNotice title="Carte indisponible" message="La carte, les tuiles et la recherche de lieux nécessitent une connexion Internet." />}
    </TabScreen>
  );
}
