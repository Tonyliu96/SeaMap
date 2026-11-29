import { useCallback, useEffect, useMemo, useState } from "react";
import TopBar from "./components/TopBar.jsx";
import StatusBar from "./components/StatusBar.jsx";
import ConsolePanel, { NavRail } from "./components/Sidebar.jsx";
import MhlBuoyForecastPanel from "./components/MhlBuoyForecastPanel.jsx";
import MarineForecastPanel from "./components/MarineForecastPanel.jsx";
import MarineMap from "./maps/MarineMap.jsx";
import { fetchTideInfo } from "./services/tides.js";
import { fetchNearbyMarineLocations } from "./services/marineForecast.js";
import { getMainPanels } from "./constants/mainPanels.js";
import { createTranslator, getInitialLanguage, persistLanguage, resolveLanguage } from "./constants/localization.js";
import { DESKTOP_QUERY, useMediaQuery } from "./hooks/useMediaQuery.js";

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
            setSelectedTideInfo={setSelectedTideInfo}
            onTidePointQuery={queryPointTide}
            marineForecastEnabled={marineForecastEnabled}
            marineForecastLocations={marineForecastLocations}
            selectedMarineLocation={selectedMarineLocation}
            onSelectMarineLocation={selectMarineLocation}
            onMarineMapPoint={selectNearestMarineLocation}
            t={t}/>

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

          {!isDesktop && dataPanel}
        </main>

        {isDesktop && dataPanel && (
          <aside className="relative z-[710] flex w-[clamp(440px,36vw,620px)] shrink-0 border-l border-line">
            {dataPanel}
          </aside>
        )}
      </div>

      <StatusBar activeLayers={activeLayers} t={t}/>
      <NavRail variant="bar" panels={panels} activeSection={activeSection} panelOpen={sidebarOpen}
          activity={navActivity} onSelect={selectSection} t={t}/>
    </div>
  );
}
