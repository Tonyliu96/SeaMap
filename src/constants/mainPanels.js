import { Database, Layers, Map, ShieldCheck, ShipWheel } from "lucide-react";

const panelDefinitions = [
  { id: "map", icon: Map, shortTitleKey: "panel.map.shortTitle", titleKey: "panel.map.title", subtitleKey: "panel.map.subtitle" },
  { id: "layers", icon: Layers, shortTitleKey: "panel.layers.shortTitle", titleKey: "panel.layers.title", subtitleKey: "panel.layers.subtitle" },
  { id: "protected", icon: ShieldCheck, shortTitleKey: "panel.safety.shortTitle", titleKey: "panel.safety.title", subtitleKey: "panel.safety.subtitle" },
  { id: "forecast", icon: ShipWheel, shortTitleKey: "panel.forecast.shortTitle", titleKey: "panel.forecast.title", subtitleKey: "panel.forecast.subtitle" },
  { id: "data", icon: Database, shortTitleKey: "panel.data.shortTitle", titleKey: "panel.data.title", subtitleKey: "panel.data.subtitle" }
];

function validatePanels(panels) {
  const ids = new Set();

  panels.forEach((panel) => {
    if (!panel.id || !panel.icon || !panel.shortTitleKey || !panel.titleKey || !panel.subtitleKey) {
      throw new Error(`Invalid main panel configuration: ${JSON.stringify(panel)}`);
    }
    if (ids.has(panel.id)) {
      throw new Error(`Duplicate main panel id: ${panel.id}`);
    }
    ids.add(panel.id);
  });
}

if (import.meta.env.DEV) validatePanels(panelDefinitions);

export function getMainPanels(t) {
  const panels = panelDefinitions.map((panel) => ({
    ...panel,
    shortTitle: t(panel.shortTitleKey),
    title: t(panel.titleKey),
    subtitle: t(panel.subtitleKey)
  }));

  if (import.meta.env.DEV) {
    panels.forEach((panel) => {
      if (!panel.shortTitle || panel.shortTitle === panel.shortTitleKey || !panel.title || panel.title === panel.titleKey || !panel.subtitle || panel.subtitle === panel.subtitleKey) {
        throw new Error(`Missing title or subtitle translation for main panel: ${panel.id}`);
      }
    });
  }

  return panels;
}

