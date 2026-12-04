import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import TopBar from "./components/TopBar.jsx";
import StatusBar from "./components/StatusBar.jsx";
import ConsolePanel, { NavRail } from "./components/Sidebar.jsx";
import UserLocationCard from "./components/UserLocationCard.jsx";
import LocateButton from "./components/LocateButton.jsx";
import MpaInfoCard from "./components/MpaInfoCard.jsx";
import TideInfoCard from "./components/TideInfoCard.jsx";
import useUserLocation from "./hooks/useUserLocation.js";
import MarineMap from "./maps/MarineMap.jsx";
import { fetchTideInfo } from "./services/tides.js";
import { fetchNearbyMarineLocations } from "./services/marineForecast.js";
import { getMainPanels } from "./constants/mainPanels.js";
import { createTranslator, getInitialLanguage, persistLanguage, resolveLanguage } from "./constants/localization.js";
import { DESKTOP_QUERY, useMediaQuery } from "./hooks/useMediaQuery.js";

// The chart-heavy data panels (recharts) load on first use, keeping the first paint light.
const MhlBuoyForecastPanel = lazy(() => import("./components/MhlBuoyForecastPanel.jsx"));
const MarineForecastPanel = lazy(() => import("./components/MarineForecastPanel.jsx"));

function readStoredTheme() {
  try {
    return localStorage.getItem("seamap-theme") !== "light";
  } catch {
    return true;
  }
}

export default function App() {
  // Night mode is the default instrument theme; day mode is opt-in.
  const [darkMode, setDarkMode] = useState(readStoredTheme);
  const [language, setLanguage] = useState(getInitialLanguage);
  const [baseMap, setBaseMap] = useState("streets");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("layers");
  const [lidarEnabled, setLidarEnabled] = useState(false);
  const [bathymetryEnabled, setBathymetryEnabled] = useState(true);
  const [showBathymetryDem, setShowBathymetryDem] = useState(false);
  const [showIsobaths, setShowIsobaths] = useState(true);
  const [showAhoDepths, setShowAhoDepths] = useState(false);
  const [bathymetryOpacity, setBathymetryOpacity] = useState(68);
  const [marineProtectedEnabled, setMarineProtectedEnabled] = useState(true);
  const [marineProtectedOpacity, setMarineProtectedOpacity] = useState(58);
  const [selectedRegion, setSelectedRegion] = useState("NSW");
  const [selectedTideInfo, setSelectedTideInfo] = useState(null);
  const [selectedMhlBuoy, setSelectedMhlBuoy] = useState(null);
  const [marineForecastEnabled, setMarineForecastEnabled] = useState(false);
  const [marineForecastLocations, setMarineForecastLocations] = useState([]);
  const [selectedMarineLocation, setSelectedMarineLocation] = useState(null);
  const [marineNearbyMessage, setMarineNearbyMessage] = useState("");
  const [mpaIdentify, setMpaIdentify] = useState(null);
  const [mpaRetryToken, setMpaRetryToken] = useState(0);
  const userLocation = useUserLocation();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  const t = useMemo(() => createTranslator(language), [language]);
  const panels = useMemo(() => getMainPanels(t), [t]);
  const currentPanel = panels.find((panel) => panel.id === activeSection) ?? panels[1];

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    try {
      localStorage.setItem("seamap-theme", darkMode ? "dark" : "light");
    } catch {
      // Storage can be unavailable (private mode); the theme still applies for this visit.
    }
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.lang = resolveLanguage(language) === "zh" ? "zh-CN" : "en";
  }, [language]);

  const updateLanguage = useCallback((nextLanguage) => {
    setLanguage(nextLanguage);
    persistLanguage(nextLanguage);
  }, []);

  const selectSection = useCallback((sectionId) => {
    if (sidebarOpen && activeSection === sectionId) {
      setSidebarOpen(false);
      return;
    }
    setActiveSection(sectionId);
    setSidebarOpen(true);
  }, [sidebarOpen, activeSection]);

  useEffect(() => {
    if (!marineProtectedEnabled) setMpaIdentify(null);
  }, [marineProtectedEnabled]);

  useEffect(() => {
    setMpaIdentify(null);
  }, [selectedRegion]);

  // Small screens have room for one bottom card: whichever opened last wins.
  useEffect(() => {
    if (!isDesktop && mpaIdentify?.status === "ready") {
      setSelectedMarineLocation(null);
      setSelectedMhlBuoy(null);
    }
  }, [isDesktop, mpaIdentify?.status]);

  useEffect(() => {
    if (!isDesktop && (selectedMarineLocation || selectedMhlBuoy)) setMpaIdentify(null);
  }, [isDesktop, selectedMarineLocation, selectedMhlBuoy]);

  // Protected-area and tide cards share one slot, so opening one closes the other.
  useEffect(() => {
    if (selectedTideInfo) setMpaIdentify(null);
  }, [selectedTideInfo]);

  useEffect(() => {
    if (mpaIdentify) setSelectedTideInfo(null);
  }, [mpaIdentify]);

  useEffect(() => {
    if (!isDesktop && selectedTideInfo?.status === "ready") {
      setSelectedMarineLocation(null);
      setSelectedMhlBuoy(null);
    }
  }, [isDesktop, selectedTideInfo?.status]);

  useEffect(() => {
    if (!isDesktop && (selectedMarineLocation || selectedMhlBuoy)) setSelectedTideInfo(null);
  }, [isDesktop, selectedMarineLocation, selectedMhlBuoy]);

  const closeTideCard = useCallback(() => setSelectedTideInfo(null), []);
  const closeMpaCard = useCallback(() => setMpaIdentify(null), []);
  const retryMpa = useCallback(() => setMpaRetryToken((value) => value + 1), []);

  // Opening a forecast from the location card needs the forecast layer on.
  const viewForecastFromLocation = useCallback((station) => {
    setMarineForecastEnabled(true);
    setSelectedMarineLocation(station);
    setSelectedMhlBuoy(null);
  }, []);

  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  const mapState = useMemo(() => ({
    baseMap,
    lidarEnabled,
    bathymetryEnabled,
    showBathymetryDem,
    showIsobaths,
    showAhoDepths,
    bathymetryOpacity: bathymetryOpacity / 100,
    marineProtectedEnabled,
    marineProtectedOpacity: marineProtectedOpacity / 100,
    selectedRegion
  }), [baseMap, lidarEnabled, bathymetryEnabled, showBathymetryDem, showIsobaths, showAhoDepths,
    bathymetryOpacity, marineProtectedEnabled, marineProtectedOpacity, selectedRegion]);

  const isNsw = selectedRegion === "NSW";
  const navActivity = useMemo(() => ({
    layers: bathymetryEnabled,
    protected: marineProtectedEnabled,
    forecast: marineForecastEnabled,
    data: lidarEnabled && isNsw
  }), [bathymetryEnabled, marineProtectedEnabled, marineForecastEnabled, lidarEnabled, isNsw]);

  const activeLayers = useMemo(() => [
    bathymetryEnabled && showIsobaths && isNsw && "isobaths",
    bathymetryEnabled && showBathymetryDem && "dem",
    bathymetryEnabled && showAhoDepths && "aho",
    marineProtectedEnabled && "mpa",
    lidarEnabled && isNsw && "lidar",
    isNsw && "buoys",
    marineForecastEnabled && "forecast"
  ].filter(Boolean), [bathymetryEnabled, showIsobaths, showBathymetryDem, showAhoDepths, marineProtectedEnabled,
    lidarEnabled, marineForecastEnabled, isNsw]);

  const queryPointTide = useCallback(async (coordinate) => {
    setSelectedTideInfo({ status: "loading", coordinate });
    try {
      const info = await fetchTideInfo(coordinate);
      setSelectedTideInfo({ status: "ready", info, coordinate });
    } catch {
      setSelectedTideInfo({ status: "error", coordinate });
    }
  }, []);

  const retryTide = useCallback(() => {
    if (selectedTideInfo?.coordinate) queryPointTide(selectedTideInfo.coordinate);
  }, [selectedTideInfo?.coordinate, queryPointTide]);

  useEffect(() => {
    if (!isNsw) setSelectedMhlBuoy(null);
  }, [isNsw]);

  useEffect(() => {
    if (!marineForecastEnabled) {
      setSelectedMarineLocation(null);
      setMarineNearbyMessage("");
    }
  }, [marineForecastEnabled]);

  // On smaller screens the data sheet and the console compete for the same
  // space, so opening station data closes the console.
  useEffect(() => {
    if ((selectedMarineLocation || selectedMhlBuoy) && !isDesktop) setSidebarOpen(false);
  }, [selectedMarineLocation, selectedMhlBuoy, isDesktop]);

  const selectNearestMarineLocation = useCallback(async ({ lat, lng }) => {
    try {
      const locations = await fetchNearbyMarineLocations({ lat, lon: lng, radiusKm: 150 });
      if (!locations.length) {
        setMarineNearbyMessage(t("marine.noNearby"));
        return;
      }
      const nearest = locations[0];
      setSelectedMarineLocation(nearest);
      setSelectedMhlBuoy(null);
      setMarineNearbyMessage(t("marine.nearestSelected", {
        name: nearest.name,
        distance: nearest.distanceKm?.toFixed(1) ?? "–"
      }));
    } catch {
      setMarineNearbyMessage(t("marine.nearbyError"));
    }
  }, [t]);

  const selectMarineLocation = useCallback((location) => {
    setSelectedMarineLocation(location);
    setSelectedMhlBuoy(null);
  }, []);

  const selectMhlBuoy = useCallback((buoy) => {
    setSelectedMhlBuoy(buoy);
    setSelectedMarineLocation(null);
  }, []);

  const closeMarinePanel = useCallback(() => setSelectedMarineLocation(null), []);
  const closeBuoyPanel = useCallback(() => setSelectedMhlBuoy(null), []);

  const dataPanel = marineForecastEnabled && selectedMarineLocation
    ? <MarineForecastPanel location={selectedMarineLocation} onClose={closeMarinePanel} language={language} docked={isDesktop} t={t}/>
    : isNsw && selectedMhlBuoy
      ? <MhlBuoyForecastPanel buoy={selectedMhlBuoy} onClose={closeBuoyPanel} docked={isDesktop} t={t}/>
      : null;

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-bg font-sans text-ink-strong">
      <TopBar
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        language={language}
        setLanguage={updateLanguage}
        selectedRegion={selectedRegion}
        setSelectedRegion={setSelectedRegion}
        t={t}/>

      <div className="relative flex min-h-0 flex-1">
        <NavRail variant="rail" panels={panels} activeSection={activeSection} panelOpen={sidebarOpen}
            activity={navActivity} onSelect={selectSection} t={t}/>

        <main className="relative isolate min-w-0 flex-1 overflow-hidden">
          <MarineMap
            {...mapState}
            selectedMhlBuoy={selectedMhlBuoy}
            setSelectedMhlBuoy={selectMhlBuoy}
            selectedTideInfo={selectedTideInfo}
            onTidePointQuery={queryPointTide}
            marineForecastEnabled={marineForecastEnabled}
            marineForecastLocations={marineForecastLocations}
            selectedMarineLocation={selectedMarineLocation}
            onSelectMarineLocation={selectMarineLocation}
            onMarineMapPoint={selectNearestMarineLocation}
            mpaActivePoint={mpaIdentify?.latlng ?? null}
            mpaRetryToken={mpaRetryToken}
            onMpaIdentify={setMpaIdentify}
            userPosition={userLocation.position}
            userFocusKey={userLocation.focusKey}
            t={t}/>

          <LocateButton status={userLocation.status} onLocate={userLocation.locate}
              onRefocus={userLocation.refocus} onStop={userLocation.stop} t={t}/>
          {(isDesktop || !dataPanel) && <UserLocationCard location={userLocation} onClose={userLocation.stop}
              onRetry={userLocation.locate} onViewForecast={viewForecastFromLocation} t={t}/>}
          <MpaInfoCard identify={mpaIdentify} onClose={closeMpaCard} onRetry={retryMpa}
              onCheckTide={queryPointTide} t={t}/>
          <TideInfoCard selection={selectedTideInfo} onClose={closeTideCard} onRetry={retryTide} t={t}/>

          <ConsolePanel
            panel={currentPanel}
            open={sidebarOpen}
            onClose={closeSidebar}
            darkMode={darkMode}
            setDarkMode={setDarkMode}
            language={language}
            setLanguage={updateLanguage}
            t={t}
            baseMap={baseMap}
            setBaseMap={setBaseMap}
            lidarEnabled={lidarEnabled}
            setLidarEnabled={setLidarEnabled}
            bathymetryEnabled={bathymetryEnabled}
            setBathymetryEnabled={setBathymetryEnabled}
            showBathymetryDem={showBathymetryDem}
            setShowBathymetryDem={setShowBathymetryDem}
            showIsobaths={showIsobaths}
            setShowIsobaths={setShowIsobaths}
            showAhoDepths={showAhoDepths}
            setShowAhoDepths={setShowAhoDepths}
            bathymetryOpacity={bathymetryOpacity}
            setBathymetryOpacity={setBathymetryOpacity}
            marineProtectedEnabled={marineProtectedEnabled}
            setMarineProtectedEnabled={setMarineProtectedEnabled}
            marineProtectedOpacity={marineProtectedOpacity}
            setMarineProtectedOpacity={setMarineProtectedOpacity}
            selectedRegion={selectedRegion}
            marineForecastEnabled={marineForecastEnabled}
            setMarineForecastEnabled={setMarineForecastEnabled}
            marineForecastLocations={marineForecastLocations}
            setMarineForecastLocations={setMarineForecastLocations}
            selectedMarineLocation={selectedMarineLocation}
            onSelectMarineLocation={selectMarineLocation}
            marineNearbyMessage={marineNearbyMessage}/>

          {!isDesktop && dataPanel && <Suspense fallback={null}>{dataPanel}</Suspense>}
        </main>

        {isDesktop && dataPanel && (
          <aside className="relative z-[710] flex w-[clamp(440px,36vw,620px)] shrink-0 border-l border-line">
            <Suspense fallback={<div className="flex-1 bg-surface" aria-busy="true"/>}>{dataPanel}</Suspense>
          </aside>
        )}
      </div>

      <StatusBar activeLayers={activeLayers} t={t}/>
      <NavRail variant="bar" panels={panels} activeSection={activeSection} panelOpen={sidebarOpen}
          activity={navActivity} onSelect={selectSection} t={t}/>
    </div>
  );
}
