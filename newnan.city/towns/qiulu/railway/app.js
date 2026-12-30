/* =========================================================
   秋鹿铁道 · QIULU RAILWAY
   A dependency-free metro network diagram editor
   ========================================================= */

(function () {
  "use strict";

  var ART_W = 1600;
  var ART_H = 1000;
  var WORLD_MIN = -50000;
  var WORLD_MAX = 50000;
  var WORLD_EXTENT = 100000;
  var APP_VERSION = "1.0.0-rc.3";
  var TITLE_LETTER_SPACING = -0.55;
  var SUBTITLE_LETTER_SPACING = 0.2;
  var EXPORT_RATIOS = [
    { key: "1:1", label: "1:1 · 方形", ratio: 1 },
    { key: "4:3", label: "4:3 · 横向", ratio: 4 / 3 },
    { key: "3:4", label: "3:4 · 纵向", ratio: 3 / 4 },
    { key: "16:9", label: "16:9 · 宽屏", ratio: 16 / 9 },
    { key: "9:16", label: "9:16 · 竖屏", ratio: 9 / 16 },
    { key: "content", label: "内容原比例", ratio: null }
  ];
  var STORAGE_KEY = "qiulu-railway.project.v1";
  var LEGACY_STORAGE_KEYS = ["metro-atlas.project.v1"];
  var HISTORY_LIMIT = 60;
  var MAX_STATIONS = 500;
  var MAX_LINES = 40;
  var MAX_VIRTUAL_NODES = 500;
  var MAX_TEXT_BOXES = 200;
  var MAX_LINE_TAGS = 20;
  var MAX_TRANSFER_LINKS = 500;
  var MAX_EXTERNAL_RAILWAYS = 12;

  var MAP_FONT = "'Arial','Helvetica Neue','HarmonyOS Sans SC','Source Han Sans SC','Noto Sans CJK SC','PingFang SC','Microsoft YaHei',sans-serif";
  var TEXT_BOX_FONTS = {
    default: {
      label: "默认无衬线",
      stack: MAP_FONT,
      widthFactor: 1
    },
    hei: {
      label: "黑体",
      stack: "'SimHei','黑体','Noto Sans CJK SC','Noto Sans SC',sans-serif",
      widthFactor: 1.02
    },
    song: {
      label: "宋体",
      stack: "'Noto Serif CJK SC','Source Han Serif SC','Songti SC','STSong','SimSun',serif",
      widthFactor: 1.01
    },
    kai: {
      label: "楷体",
      stack: "'KaiTi','STKaiti','Kaiti SC','Kaiti','楷体','Noto Serif CJK SC',serif",
      widthFactor: 1.03
    },
    fangsong: {
      label: "仿宋",
      stack: "'FangSong','STFangsong','FangSong_GB2312','仿宋','Noto Serif CJK SC',serif",
      widthFactor: 1.02
    },
    mono: {
      label: "等宽",
      stack: "'SFMono-Regular','Consolas','Liberation Mono','Menlo','Noto Sans Mono CJK SC',monospace",
      widthFactor: 1.05
    }
  };

  var LINE_COLOR_PRESETS = [
    { line: "1", name: "1号线", color: "#3A9AD9" },
    { line: "2", name: "2号线", color: "#E87378" },
    { line: "3", name: "3号线", color: "#D0AAC5" },
    { line: "4", name: "4号线", color: "#6AC3B2" },
    { line: "5", name: "5号线", color: "#C7E58C" },
    { line: "6", name: "6号线", color: "#7F87D0" },
    { line: "7", name: "7号线", color: "#B27080", planned: true },
    { line: "8", name: "8号线", color: "#DFBF60" },
    { line: "9", name: "9号线", color: "#EBA95A" },
    { line: "10", name: "10号线", color: "#72BD84" },
    { line: "11", name: "11号线", color: "#CB964B", planned: true },
    { line: "12", name: "12号线", color: "#8E8C8C", planned: true },
    { line: "14", name: "14号线", color: "#46C1D2" },
    { line: "15", name: "15号线", color: "#D08CA4" },
    { line: "16", name: "16号线", color: "#E99D86" },
    { line: "17", name: "17号线", color: "#7A899F", planned: true },
    { line: "21", name: "21号线", color: "#879687", planned: true },
    { line: "户", name: "西户线", color: "#8C58A2" },
    { line: "云", name: "云巴", color: "#4CB1DD" }
  ];
  var LINE_COLORS = LINE_COLOR_PRESETS.map(function (item) { return item.color; });

  // Keep the project keys stable. Paper colours belong to the drawing, never to the editor UI.
  var THEMES = {
    paper: { key: "paper", name: "暖白", bg: "#FFFEFD", bgSoft: "#F5F1EB", ink: "#211F21", muted: "#484B52", faint: "#90949C", rule: "#D1CFCC", accent: "#2058DC" },
    snow: { key: "snow", name: "纯白", bg: "#FFFFFF", bgSoft: "#F3F6FA", ink: "#1E2026", muted: "#41464E", faint: "#898E99", rule: "#D2D6DE", accent: "#2058DC" },
    mist: { key: "mist", name: "雾青", bg: "#F0F8F8", bgSoft: "#E3EFF2", ink: "#17272D", muted: "#42535B", faint: "#899CA5", rule: "#C9DBDF", accent: "#2058DC" }
  };

  var LABEL_DIRECTIONS = ["nw", "n", "ne", "w", "auto", "e", "sw", "s", "se"];
  var LABEL_ALIGNS = ["auto", "left", "center", "right"];
  var STATION_LABEL_SIZE = 15.2;
  var STATION_EN_SIZE = 7.95;
  var STATION_EN_BASELINE = 9.35;
  var TRAM_STATION_LABEL_SIZE = 10.2;
  var TRAM_STATION_MARKER_SCALE = 0.7;
  var TRAM_TAG_SCALE = 0.78;
  var STATION_PASSING_LABEL = "越行站";
  var STATION_PASSING_LABEL_SIZE = 8.6;
  var STATION_PASSING_LABEL_WIDTH = STATION_PASSING_LABEL_SIZE * STATION_PASSING_LABEL.length;
  var STATION_PASSING_LABEL_GAP = 4;

  var LINE_MIN_WIDTH = 4;
  var LINE_TYPES = {
    standard: { label: "普通线路", defaultWidth: 10, maxWidth: 18 },
    tram: { label: "有轨电车", defaultWidth: 5, maxWidth: 8 }
  };

  var LINE_STYLES = {
    rounded: "折线 45°",
    roundedFlip: "翻转 45°",
    orthogonal: "折线 90°",
    orthogonalFlip: "翻转 90°",
    diagonal90: "斜 90°",
    diagonal90Flip: "翻转斜 90°",
    curved: "弧线",
    straight: "直连"
  };

  var STATION_ICON_TYPES = {
    rail: { name: "火车站" },
    airport: { name: "机场" },
    port: { name: "港口" },
    ice: { name: "冰道" },
    nether: { name: "下界门" },
    minecart: { name: "矿车" },
    creeper: { name: "苦力怕" }
  };

  var STATION_ICON_GROUPS = [
    { name: "交通接驳", en: "TRANSPORT", keys: ["", "rail", "airport", "port"] },
    { name: "Minecraft 地标", en: "MINECRAFT", keys: ["ice", "nether", "minecart", "creeper"] }
  ];

  var STATION_ICON_BADGE_RADIUS = 8;

  function stationIcons(station) {
    if (!station) return [];
    var source = Array.isArray(station.icons) ? station.icons : (station.icon ? [station.icon] : []);
    var seen = {};
    var result = [];
    source.forEach(function (iconKey) {
      var key = String(iconKey || "");
      if (!STATION_ICON_TYPES[key] || seen[key]) return;
      seen[key] = true;
      result.push(key);
    });
    return result;
  }

  function stationIconNames(station) {
    return stationIcons(station).map(function (iconKey) {
      return STATION_ICON_TYPES[iconKey] ? STATION_ICON_TYPES[iconKey].name : iconKey;
    });
  }

  function stationHasRail(station) {
    return stationIcons(station).indexOf("rail") !== -1;
  }

  function stationExternalRailways(station) {
    return station && Array.isArray(station.externalRailways) ? station.externalRailways : [];
  }

  function activeExternalRailways(station) {
    if (!stationHasRail(station)) return [];
    return stationExternalRailways(station).filter(function (rail) {
      return rail && String(rail.code || "").trim() && isHexColor(rail.color);
    }).slice(0, MAX_EXTERNAL_RAILWAYS);
  }

  function stationService(station, refs) {
    var railways = activeExternalRailways(station);
    var regularLines = refs.filter(function (line) { return line.type !== "tram"; });
    var tramOnly = refs.length > 0 && regularLines.length === 0 && railways.length === 0;
    var transferLines = tramOnly ? refs : regularLines;
    return {
      tramOnly: tramOnly,
      transferLines: transferLines,
      externalRailways: railways,
      transferLineCount: refs.length ? transferLines.length + railways.length : 0
    };
  }

  function stationHasMergedIcons(station) {
    if (!station || (station.iconMerge !== "horizontal" && station.iconMerge !== "vertical")) return false;
    return stationIcons(station).length >= 2;
  }

  // The official 城际车站 layer (including 秋鹿站) uses this 22 × 19 marker.
  // https://dynmap1.newnan.city:30443/tiles/_markers_/ihr.png
  // Keep the original pixels inline so exported maps work without the map server.
  var NEWNAN_INTERCITY_ICON = "data:image/png;base64," +
    "iVBORw0KGgoAAAANSUhEUgAAABYAAAATCAYAAACUef2IAAAACXBIWXMAABJ0AAASdAHeZh94AAAABGdBTUEAALGOfPtRkwAA" +
    "ACBjSFJNAAB6JQAAgIMAAPn/AACA6QAAdTAAAOpgAAA6mAAAF2+SX8VGAAAD4klEQVR42mL8//8/Ay0AQAAxMdAIAAQQCzJn" +
    "4sSJIs+fP5/Kycmp8Q8IGBkZ9/v6+lbw8PD8+vLlC8OvX78Ytm3bxvDhw4cwBQWFHHFxcfV37949uHbt2iwJCYm5DQ0NcLMA" +
    "AgjF4IsXL9pMnz49jJ2dHcw/d+6cwYwZM6YJCgreMTQ0ZBAVFWX48+dPRnJy8nQDAwOYNrG7d++azZ8/XxvILoIJAgQQSlAI" +
    "CQndWrNmzdXfv3+DXMWwGwhkZGTeioiIMHBzczPcuXNHwcXFpU1PT48BaOHxhISE5q6urj1SUlIMQMvSkc0CCCAUg4G+v9bb" +
    "21vz48cPhqtXr/5csWJFOjMz83sBAQGGJ0+eMNy+fdvfyspKEGjfw+vXr/v9/fu3Duhavx07dlxTVFRkRjYLIIBQgmLZsmUg" +
    "l/0BuQ4YHEwvX778N2fOHAZNTU0GYLgziImJKYDot2/fXgGG7xugQxhevXr1HeiTi0DtGshmAQQQisHAsGRgY2P7febMmTc3" +
    "b978AYy0jyDXvn//nuHbt28MXFxcL0+fPv0aGGEvDxw4APIhg7m5uai6uro5UPtvZLMAAogROR03NTWBDNH//v17JQsLyz+g" +
    "3JXPnz//BalhYmJiYGVlVQCGvyxQ7h0wWG4BUwarq6urd0xMjPGlS5c+6evr88PMAgggFBeDwhGYrKSA4RwuKSlJdJoFpp5/" +
    "q1evbgEaDBcDCCAUg3V1dRmePXv2Zd26dQ+B6ZIRmEr+AyPoD9DFjEDXMgDT+O/Hjx//BQYJyPV/gb74CozoZ1u3bl1kbW29" +
    "EdksgABCMRiUbIAufn/58uX7wFj/DzQoHZiknoLkgBHJAEwlicLCwsHAYLgItJQViL/+/PlzpoeHxz1lZWUUXwAEEIrBOTk5" +
    "DMDcxg+MIIcXL14wmJiY/AZG6Lfo6GiGK1eugFKHYnd3t2NPTw87Hx+fZFpamiIw3Uc8evQoDBjRJ5HNAggglHQcFxfH4Obm" +
    "9g/oClBk/UxPT2cCJitQjmT4+vUryPt/QOqASfE7MFw3Hz58+FNISIgc0NAFwPQsimwWQAChGAwqD4DpVAoUnsCYZwUaIAkM" +
    "U3D5ICsry8DBwQFOQsAy4z8wqPLXr1/vA/Td18TERA1gVp+MbBZAAKEYfPToUXsjI6MGUFgD0yYTMDt3nT171vrUqVNMIF8A" +
    "DWaAGswKNJjB2Nj48JEjR5o/fvzIAAyuEGSzAAIIPSjmpaamKgOz8UdgRvlYXFxsFBkZuRCokRuYtkEZ5CswhXwE4s/ATMII" +
    "tBCUkvo2b968b8+ePTeRzQIIIEZaFfQAAUSzgh4gwAAPjLjg1BFVLgAAAABJRU5ErkJggg==";

  // Each pictogram is drawn in a 24-unit cell, shared by the inspector, map and key.
  var RAIL_GLYPHS = {
    newnan: { name: "牛腩城际", color: "#252426", background: "#252426", body: '<image class="newnan-intercity" href="' +
      NEWNAN_INTERCITY_ICON + '" x="-1.6" y=".25" width="27.2" height="23.5"/>' },
    china: { name: "国铁", color: "#CA2541", body: '<path class="china-railway" d="M2 12C5 5 13 3 22 3v2C15 5 13 9 22 11v3C12 12 10 8 13 6C7 9 15 15 20 17l-2 2C10 16 7 12 9 8c-4 4 1 9 5 12l-3 1C6 17 4 14 6 11c-2 2-1 6 1 8l-3-1c-1-2-2-4-2-6Z"/>' },
  };

  function validRailStyle(style) {
    return typeof style === "string" && Object.prototype.hasOwnProperty.call(RAIL_GLYPHS, style);
  }

  function effectiveRailStyle(station) {
    return station.railIconStyle || project.railIconStyle;
  }

  var STATION_GLYPHS = {
    airport: { color: "#145F9C", body: '<path d="M10.4 4Q10.6 1 12 1t1.6 3l.32 5.2 8.4 5.6v2.35l-8.4-3.25-.45 5.1 2.67 2.3v1.4L12 21.5l-4.14 1.2v-1.4l2.67-2.3-.45-5.1-8.4 3.25v-2.35l8.4-5.6Z"/>' },
    port: { color: "#1C7299", body: '<path d="M10 2h4v3h4v5l-2-.6V7H8v2.4l-2 .6V5h4ZM2 13l10-3.5L22 13l-3.5 5-3.3-1.3L12 18l-3.2-1.3L5.5 18Zm0 7 3.5-1.3L9 20l3-1.3 3 1.3 3.5-1.3L22 20v2l-3.5-1.2L15 22l-3-1.2L9 22l-3.5-1.2L2 22Z"/>' },
    ice: { color: "#008CAA", body: '<path fill="none" stroke="currentColor" stroke-width="2.25" d="M12 1v22M2.5 6.5l19 11M2.5 17.5l19-11M8.6 3.4 12 6l3.4-2.6M8.6 20.6 12 18l3.4 2.6M3 10.5 7 9l-.5-4M21 13.5 17 15l.5 4M3 13.5 7 15l-.5 4M21 10.5 17 9l.5-4"/>' },
    nether: { color: "#7448A5", body: '<path fill-rule="evenodd" d="M4 2h16v20H4Zm3 3v14h10V5Zm6 2 2 1-3 4 2 1-4 5 1-4-2-1Z"/>' },
    minecart: { color: "#805947", body: '<path d="M2 5h20l-3 10H5Zm4 12h4v3H6Zm8 0h4v3h-4ZM2 21h20v1H2Z"/>' },
    creeper: { color: "#398344", body: '<path d="M4 5h5v5H4Zm11 0h5v5h-5Zm-6 5h6v3h3v7h-3v-3H9v3H6v-7h3Z"/>' }
  };

  /* ---------- Sample network ---------- */

  function createSampleProject() {
    return normaliseProject({
      formatVersion: 1,
      title: "西安地铁 · 示例线网",
      subtitle: "QIULU RAILWAY · NETWORK DIAGRAM 3.0",
      theme: "paper",
      showGrid: true,
      snap: true,
      bilingual: false,
      showTitle: true,
      showStats: true,
      showRouteLegend: true,
      showNotesLegend: true,
      titleFontSize: 48,
      subtitleFontSize: 10.5,
      subtitleAlign: "left",
      statsFontSize: 20,
      statsLayout: "horizontal",
      routeLegendFontSize: 11,
      routeLegendColumns: 2,
      noteLegendFontSize: 10,
      noteLegendColumns: 2,
      titleOffset: null,
      statsOffset: null,
      routeLegendOffset: null,
      notesLegendOffset: null,
      contentOffset: { x: 0, y: 0 },
      virtualNodes: [],
      textBoxes: [],
      transferLinks: [],
      lines: [
        {
          id: "line-1",
          code: "1",
          name: "1号线",
          color: "#3A9AD9",
          width: 10,
          pathStyle: "rounded",
          visible: true,
          stations: ["xa-xianyang", "xa-yuxiangmen", "xa-beidajie", "xa-wulukou", "xa-tonghuamen", "xa-fangzhicheng"]
        },
        {
          id: "line-2",
          code: "2",
          name: "2号线",
          color: "#E87378",
          width: 10,
          pathStyle: "rounded",
          visible: true,
          stations: ["xa-xianbei", "xa-daminggong", "xa-beidajie", "xa-zhonglou", "xa-xiaozhai", "xa-weiqunan"]
        },
        {
          id: "line-3",
          code: "3",
          name: "3号线",
          color: "#D0AAC5",
          width: 10,
          pathStyle: "rounded",
          visible: true,
          stations: ["xa-yuhuazhai", "xa-xiaozhai", "xa-dayanta", "xa-tonghuamen", "xa-port"]
        },
        {
          id: "line-4",
          code: "4",
          name: "4号线",
          color: "#6AC3B2",
          width: 10,
          pathStyle: "rounded",
          visible: true,
          stations: ["xa-xianbei", "xa-xingzheng", "xa-wulukou", "xa-dachashi", "xa-dayanta", "xa-aerospace"]
        },
        {
          id: "line-5",
          code: "5",
          name: "5号线",
          color: "#C7E58C",
          width: 10,
          pathStyle: "rounded",
          visible: true,
          stations: ["xa-innovation", "xa-nwpu", "xa-nanmen", "xa-qinglongsi", "xa-xianeast"]
        },
        {
          id: "line-6",
          code: "6",
          name: "6号线",
          color: "#7F87D0",
          width: 10,
          pathStyle: "rounded",
          visible: true,
          stations: ["xa-nwpu", "xa-provstadium", "xa-dachashi", "xa-wanshounanlu", "xa-fangzhicheng"]
        },
        {
          id: "line-7",
          code: "7",
          name: "7号线",
          color: "#B27080",
          width: 10,
          pathStyle: "rounded",
          visible: true,
          segments: [
            { from: "xa-yuxiangmen", to: "xa-shangwumen", elevated: false, unopened: true },
            { from: "xa-shangwumen", to: "xa-longshouxi", elevated: false, unopened: true }
          ],
          stations: ["xa-yuxiangmen", "xa-shangwumen", "xa-longshouxi"]
        },
        {
          id: "line-8",
          code: "8",
          name: "8号线",
          color: "#DFBF60",
          width: 10,
          pathStyle: "curved",
          loop: true,
          visible: true,
          stations: ["xa-citylibrary", "xa-shijiajie", "xa-wanshounanlu", "xa-expo", "xa-xiaozhai", "xa-provstadium", "xa-kaiyuanmen", "xa-yanpingmen"]
        },
        {
          id: "line-9",
          code: "9",
          name: "9号线",
          color: "#EBA95A",
          width: 10,
          pathStyle: "rounded",
          visible: true,
          segments: [
            { from: "xa-xiangwang", to: "xa-huaqingchi", elevated: true, unopened: false },
            { from: "xa-huaqingchi", to: "xa-qinlingxi", elevated: true, unopened: false }
          ],
          stations: ["xa-fangzhicheng", "xa-xiangwang", "xa-huaqingchi", "xa-qinlingxi"]
        },
        {
          id: "line-10",
          code: "10",
          name: "10号线",
          color: "#72BD84",
          width: 10,
          pathStyle: "rounded",
          visible: true,
          segments: [
            { from: "xa-jingwei", to: "xa-heshao", elevated: true, unopened: false }
          ],
          stations: ["xa-yangjiazhuang", "xa-jingwei", "xa-heshao", "xa-zhaohui"]
        },
        {
          id: "line-14",
          code: "14",
          name: "14号线",
          color: "#46C1D2",
          width: 10,
          pathStyle: "rounded",
          visible: true,
          segments: [
            { from: "xa-airport", to: "xa-shuangzhai", elevated: true, unopened: false }
          ],
          stations: ["xa-airport", "xa-shuangzhai", "xa-xianbei", "xa-heshao"]
        },
        {
          id: "line-15",
          code: "15",
          name: "15号线",
          color: "#D08CA4",
          width: 10,
          pathStyle: "rounded",
          visible: true,
          segments: [
            { from: "xa-xiliu", to: "xa-changan", elevated: true, unopened: false }
          ],
          stations: ["xa-xiliu", "xa-changan", "xa-weiqunan", "xa-aerospace", "xa-hanjiawan"]
        },
        {
          id: "line-16",
          code: "16",
          name: "16号线",
          color: "#E99D86",
          width: 10,
          pathStyle: "rounded",
          visible: true,
          stations: ["xa-shijingli", "xa-football", "xa-qinchuangyuan"]
        }
      ],
      stations: [
        { id: "xa-xianyang", name: "咸阳西站", en: "XIANYANG WEST RAILWAY STATION", x: 260, y: 460, label: "n", icons: ["rail"] },
        { id: "xa-yuxiangmen", name: "玉祥门", en: "YUXIANGMEN", x: 620, y: 460, label: "s" },
        { id: "xa-shangwumen", name: "尚武门", en: "SHANGWUMEN", x: 600, y: 360, label: "w", unopened: true },
        { id: "xa-longshouxi", name: "龙首西", en: "LONGSHOU WEST", x: 660, y: 270, label: "w", unopened: true },
        { id: "xa-beidajie", name: "北大街", en: "BEIDAJIE", x: 820, y: 460, label: "nw" },
        { id: "xa-wulukou", name: "五路口", en: "WULUKOU", x: 960, y: 460, label: "ne" },
        { id: "xa-tonghuamen", name: "通化门", en: "TONGHUAMEN", x: 1140, y: 460, label: "nw" },
        { id: "xa-fangzhicheng", name: "纺织城", en: "FANGZHICHENG", x: 1300, y: 460, label: "ne" },
        { id: "xa-xianbei", name: "西安北站", en: "XI'AN NORTH RAILWAY STATION", x: 820, y: 230, label: "n", icons: ["rail"] },
        { id: "xa-daminggong", name: "大明宫西", en: "DAMINGGONG WEST", x: 820, y: 340, label: "e" },
        { id: "xa-zhonglou", name: "钟楼", en: "BELL TOWER", x: 820, y: 540, label: "w" },
        { id: "xa-xiaozhai", name: "小寨", en: "XIAOZHAI", x: 820, y: 660, label: "nw" },
        { id: "xa-weiqunan", name: "韦曲南", en: "WEIQUNAN", x: 820, y: 800, label: "s" },
        { id: "xa-yuhuazhai", name: "鱼化寨", en: "YUHUAZHAI", x: 380, y: 770, label: "nw" },
        { id: "xa-dayanta", name: "大雁塔", en: "BIG WILD GOOSE PAGODA", x: 1040, y: 600, label: "e" },
        { id: "xa-port", name: "国际港务区", en: "INTERNATIONAL PORT", x: 1330, y: 370, label: "e" },
        { id: "xa-xingzheng", name: "行政中心", en: "ADMINISTRATIVE CENTER", x: 930, y: 330, label: "e" },
        { id: "xa-dachashi", name: "大差市", en: "DACHASHI", x: 1020, y: 520, label: "e" },
        { id: "xa-aerospace", name: "航天新城", en: "AEROSPACE NEW CITY", x: 1100, y: 740, label: "e" },
        { id: "xa-innovation", name: "创新港", en: "INNOVATION HARBOUR", x: 280, y: 700, label: "s" },
        { id: "xa-nwpu", name: "西北工业大学", en: "NORTHWESTERN POLYTECHNICAL UNIVERSITY", x: 620, y: 700, label: "sw" },
        { id: "xa-nanmen", name: "南门", en: "SOUTH GATE", x: 780, y: 710, label: "s" },
        { id: "xa-qinglongsi", name: "青龙寺", en: "QINGLONG TEMPLE", x: 980, y: 700, label: "s" },
        { id: "xa-xianeast", name: "西安东站", en: "XI'AN EAST RAILWAY STATION", x: 1250, y: 670, label: "e", icons: ["rail"] },
        { id: "xa-provstadium", name: "省体育馆", en: "PROVINCIAL STADIUM", x: 680, y: 590, label: "w" },
        { id: "xa-wanshounanlu", name: "万寿南路", en: "WANSHOU SOUTH ROAD", x: 1120, y: 560, label: "se" },
        { id: "xa-citylibrary", name: "市图书馆", en: "CITY LIBRARY", x: 740, y: 310, label: "n" },
        { id: "xa-shijiajie", name: "石家街", en: "SHIJIAJIE", x: 1080, y: 380, label: "e" },
        { id: "xa-expo", name: "会展中心", en: "CONVENTION & EXHIBITION CENTER", x: 990, y: 650, label: "s" },
        { id: "xa-kaiyuanmen", name: "开远门", en: "KAIYUANMEN", x: 680, y: 450, label: "w" },
        { id: "xa-yanpingmen", name: "延平门", en: "YANPINGMEN", x: 700, y: 350, label: "nw" },
        { id: "xa-xiangwang", name: "香王", en: "XIANGWANG", x: 1380, y: 520, label: "e" },
        { id: "xa-huaqingchi", name: "华清池", en: "HUAQING PALACE", x: 1420, y: 600, label: "e" },
        { id: "xa-qinlingxi", name: "秦陵西", en: "QINLING WEST", x: 1470, y: 680, label: "s" },
        { id: "xa-yangjiazhuang", name: "杨家庄", en: "YANGJIAZHUANG", x: 1000, y: 330, label: "n" },
        { id: "xa-jingwei", name: "泾渭半岛", en: "JINGWEI PENINSULA", x: 1080, y: 270, label: "w" },
        { id: "xa-heshao", name: "贺韶", en: "HESHAO", x: 1120, y: 230, label: "n" },
        { id: "xa-zhaohui", name: "昭慧广场", en: "ZHAOHUI SQUARE", x: 1260, y: 200, label: "n" },
        { id: "xa-airport", name: "机场西", en: "AIRPORT WEST", x: 250, y: 230, label: "s", icons: ["airport"] },
        { id: "xa-shuangzhai", name: "双寨", en: "SHUANGZHAI", x: 560, y: 230, label: "n" },
        { id: "xa-xiliu", name: "细柳", en: "XILIU", x: 320, y: 800, label: "s" },
        { id: "xa-changan", name: "长安广场", en: "CHANG'AN SQUARE", x: 620, y: 820, label: "s" },
        { id: "xa-hanjiawan", name: "韩家湾", en: "HANJIAWAN", x: 1240, y: 810, label: "s" },
        { id: "xa-shijingli", name: "诗经里", en: "SHIJINGLI", x: 270, y: 620, label: "n" },
        { id: "xa-football", name: "西安国际足球中心", en: "XI'AN INTERNATIONAL FOOTBALL CENTER", x: 400, y: 560, label: "w" },
        { id: "xa-qinchuangyuan", name: "秦创原中心", en: "QINCHUANGYUAN CENTER", x: 520, y: 440, label: "nw" }
      ]
    });
  }

  /* ---------- State ---------- */

  var el = {};
  var project = createSampleProject();
  var undoStack = [];
  var redoStack = [];
  var idCounter = 0;
  var ui = {
    tool: "select",
    selection: null,
    activeLineId: project.lines[0].id,
    view: { scale: 0.62, tx: 0, ty: 0 },
    drag: null,
    guides: null,
    fieldBaseline: null,
    transferLinkMode: null,
    exportRatio: "1:1",
    spacePressed: false,
    saveTimer: null,
    saveState: "saved",
    initialised: false
  };
  var modalState = {
    open: false,
    onClose: null,
    returnFocus: null
  };

  /* ---------- Small utilities ---------- */

  function byId(id) {
    return document.getElementById(id);
  }

  function escapeXml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      if (ch === "&") return "&amp;";
      if (ch === "<") return "&lt;";
      if (ch === ">") return "&gt;";
      if (ch === '"') return "&quot;";
      return "&#39;";
    });
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function uid(prefix) {
    idCounter += 1;
    return prefix + "_" + Date.now().toString(36) + "_" + idCounter.toString(36) + Math.random().toString(36).slice(2, 5);
  }

  function truncateText(value, max) {
    var chars = Array.from(String(value || ""));
    if (chars.length <= max) return String(value || "");
    return chars.slice(0, Math.max(1, max - 1)).join("") + "…";
  }

  function estimateTextWidth(value, size) {
    var total = 0;
    Array.from(String(value || "")).forEach(function (ch) {
      var code = ch.codePointAt(0);
      if (code > 0x2e80) total += 1.0;
      else if (/[a-zA-Z0-9]/.test(ch)) total += 0.62;
      else if (/\s/.test(ch)) total += 0.32;
      else total += 0.45;
    });
    return total * size;
  }

  function textBoxLines(box) {
    var lines = String(box && box.text != null ? box.text : "").replace(/\r\n/g, "\n").split("\n");
    if (lines.length > 40) lines = lines.slice(0, 40);
    return lines;
  }

  function textBoxFontKey(box) {
    var key = String(box && box.font != null ? box.font : "default");
    return TEXT_BOX_FONTS[key] ? key : "default";
  }

  function textBoxTextColor(box, theme) {
    var value = String(box && box.color != null ? box.color : "");
    return isHexColor(value) ? value.toUpperCase() : (theme || getTheme()).ink;
  }

  function textBoxMetrics(box) {
    var fontSize = clamp(Number(box && box.fontSize) || 20, 8, 96);
    var lines = textBoxLines(box);
    var lineHeight = Math.round(fontSize * 1.24 * 10) / 10;
    var fontConfig = TEXT_BOX_FONTS[textBoxFontKey(box)] || TEXT_BOX_FONTS.default;
    var contentWidth = 0;
    lines.forEach(function (line) {
      contentWidth = Math.max(contentWidth, estimateTextWidth(line, fontSize) * fontConfig.widthFactor);
    });
    if (!String(box && box.text != null ? box.text : "").length) {
      contentWidth = estimateTextWidth("输入文本", fontSize) * fontConfig.widthFactor;
    }
    return {
      lines: lines,
      fontSize: fontSize,
      lineHeight: lineHeight,
      width: Math.max(52, Math.round((contentWidth + 10) * 10) / 10),
      height: Math.max(Math.round((lines.length * lineHeight + 8) * 10) / 10, Math.round((fontSize + 12) * 10) / 10)
    };
  }

  function textBoxBounds(box) {
    var metrics = textBoxMetrics(box);
    return {
      x: box.x,
      y: box.y,
      width: metrics.width,
      height: metrics.height
    };
  }

  function displayTitle() {
    var value = String(project.title || "").trim();
    return value || "未命名线网";
  }

  function displayStationName(station) {
    var value = String(station.name || "").trim();
    return value || "未命名车站";
  }

  function displayLineName(line) {
    var value = String(line.name || "").trim();
    if (value) return value;
    return String(line.code || "").trim() ? String(line.code).trim() + "号线" : "未命名线路";
  }

  function isHexColor(value) {
    return /^#[0-9a-fA-F]{6}$/.test(String(value || ""));
  }

  function normaliseHexColor(value) {
    var raw = String(value == null ? "" : value).trim();
    if (!raw) return null;
    if (raw.charAt(0) !== "#") raw = "#" + raw;
    if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
      raw = "#" + raw.charAt(1) + raw.charAt(1) + raw.charAt(2) + raw.charAt(2) + raw.charAt(3) + raw.charAt(3);
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(raw)) return null;
    return raw.toUpperCase();
  }

  function colorPresetRowMarkup(colors, current, action, extraAttributes) {
    var currentValue = String(current || "").toUpperCase();
    return '<div class="color-preset-row">' + colors.map(function (item) {
      var color = typeof item === "string" ? item : item.color;
      var name = typeof item === "string" ? item : item.name;
      var selected = color.toUpperCase() === currentValue;
      return '<button type="button" class="color-preset-swatch' + (selected ? ' is-selected' : '') + '" style="--swatch-color:' + escapeXml(color) + '" data-action="' + escapeXml(action) + '" data-color="' + escapeXml(color) + '"' + (extraAttributes || '') + ' title="' + escapeXml(name + ' ' + color) + '" aria-label="' + escapeXml('使用颜色 ' + name + ' ' + color) + '" aria-pressed="' + selected + '"></button>';
    }).join("") + '</div>';
  }

  function colorHexRowMarkup(value, field, extraAttributes, inputId) {
    return '<div class="color-hex-row"><span class="color-hex-prefix">HEX</span><input class="text-input is-mono color-hex-input" ' + (inputId ? 'id="' + escapeXml(inputId) + '" ' : '') + 'data-field="' + escapeXml(field) + '" type="text" maxlength="7" value="' + escapeXml(value) + '" placeholder="#RRGGBB" spellcheck="false" autocomplete="off" ' + (extraAttributes || '') + ' aria-label="十六进制颜色"></div>';
  }

  function lineTagTextColor(hex) {
    // The compact enamel plates use white type, with black for yellow and very pale inks.
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return (r + 2 * g + b > 850 || (g > 182 && r > 147 && b < g * .76)) ? "#19181A" : "#fff";
  }

  var AUTO_EN_EXACT = {
    "新车站": "NEW STATION",
    "新站": "NEW STATION",
    "市政府": "CITY GOVERNMENT",
    "省政府": "PROVINCIAL GOVERNMENT",
    "市民中心": "CIVIC CENTER",
    "国际机场": "INTERNATIONAL AIRPORT",
    "火车站": "RAILWAY STATION",
    "高铁站": "HIGH-SPEED RAILWAY STATION",
    "客运站": "COACH STATION",
    "机场": "AIRPORT",
    "大学城": "UNIVERSITY TOWN",
    "钟楼": "BELL TOWER",
    "鼓楼": "DRUM TOWER",
    "南门": "SOUTH GATE",
    "北门": "NORTH GATE",
    "东门": "EAST GATE",
    "西门": "WEST GATE",
    "大雁塔": "BIG WILD GOOSE PAGODA",
    "小雁塔": "SMALL WILD GOOSE PAGODA"
  };

  var AUTO_EN_SUFFIXES = [
    ["国际机场", "INTERNATIONAL AIRPORT"],
    ["高铁站", "HIGH-SPEED RAILWAY STATION"],
    ["火车站", "RAILWAY STATION"],
    ["客运站", "COACH STATION"],
    ["航站楼", "TERMINAL"],
    ["体育中心", "SPORTS CENTER"],
    ["会展中心", "CONVENTION & EXHIBITION CENTER"],
    ["文化中心", "CULTURE CENTER"],
    ["艺术中心", "ART CENTER"],
    ["金融中心", "FINANCIAL CENTER"],
    ["购物中心", "SHOPPING CENTER"],
    ["图书馆", "LIBRARY"],
    ["博物馆", "MUSEUM"],
    ["美术馆", "ART MUSEUM"],
    ["展览馆", "EXHIBITION HALL"],
    ["体育馆", "GYMNASIUM"],
    ["体育场", "STADIUM"],
    ["大剧院", "GRAND THEATER"],
    ["剧院", "THEATER"],
    ["大学城", "UNIVERSITY TOWN"],
    ["大学", "UNIVERSITY"],
    ["学院", "COLLEGE"],
    ["医院", "HOSPITAL"],
    ["产业园", "INDUSTRIAL PARK"],
    ["科技园", "SCIENCE PARK"],
    ["软件园", "SOFTWARE PARK"],
    ["工业园", "INDUSTRIAL PARK"],
    ["开发区", "DEVELOPMENT ZONE"],
    ["新区", "NEW DISTRICT"],
    ["植物园", "BOTANICAL GARDEN"],
    ["动物园", "ZOO"],
    ["广场", "SQUARE"],
    ["公园", "PARK"],
    ["花园", "GARDEN"],
    ["中心", "CENTER"],
    ["市场", "MARKET"],
    ["商城", "MALL"],
    ["酒店", "HOTEL"],
    ["大厦", "BUILDING"],
    ["大楼", "BUILDING"],
    ["社区", "COMMUNITY"],
    ["车站", "STATION"],
    ["站", "STATION"],
    ["村", "VILLAGE"],
    ["镇", "TOWN"],
    ["港", "PORT"],
    ["湾", "BAY"],
    ["门", "GATE"],
    ["塔", "TOWER"],
    ["寺", "TEMPLE"],
    ["宫", "PALACE"],
    ["楼", "TOWER"],
    ["城", "CITY"],
    ["区", "DISTRICT"]
  ];

  var AUTO_EN_PINYIN_WORDS = [
    ["西安", "XI'AN"],
    ["咸阳", "XIANYANG"],
    ["长安", "CHANG'AN"],
    ["临潼", "LINTONG"],
    ["鄠邑", "HUYI"],
    ["高陵", "GAOLING"],
    ["阎良", "YANLIANG"],
    ["周至", "ZHOUZHI"],
    ["蓝田", "LANTIAN"],
    ["杨凌", "YANGLING"]
  ];

  var AUTO_EN_DIRECTIONS = {
    "东北": "NORTHEAST",
    "西北": "NORTHWEST",
    "东南": "SOUTHEAST",
    "西南": "SOUTHWEST",
    "东": "EAST",
    "西": "WEST",
    "南": "SOUTH",
    "北": "NORTH"
  };

  var AUTO_EN_DIRECTION_SUFFIXES = {
    "站": true,
    "车站": true,
    "火车站": true,
    "高铁站": true,
    "客运站": true,
    "机场": true,
    "航站楼": true
  };

  var pinyinLookup = null;
  var sampleEnglishLookup = null;

  function getPinyinLookup() {
    if (pinyinLookup) return pinyinLookup;
    pinyinLookup = {};
    var raw = typeof window !== "undefined" && typeof window.METRO_PINYIN_DATA === "string" ? window.METRO_PINYIN_DATA : "";
    raw.split("|").forEach(function (token) {
      if (token.length > 1) {
        var char = token.charAt(0);
        if (!pinyinLookup[char]) pinyinLookup[char] = token.slice(1);
      }
    });
    return pinyinLookup;
  }

  function getSampleEnglishLookup() {
    if (sampleEnglishLookup) return sampleEnglishLookup;
    sampleEnglishLookup = {};
    try {
      createSampleProject().stations.forEach(function (station) {
        if (station.name && station.en) sampleEnglishLookup[station.name] = String(station.en).trim().toUpperCase();
      });
    } catch (error) {}
    return sampleEnglishLookup;
  }

  function cleanEnglishName(value) {
    return String(value || "").replace(/\s+/g, " ").trim().toUpperCase();
  }

  function pinyinText(value) {
    var lookup = getPinyinLookup();
    var text = String(value || "");
    var words = AUTO_EN_PINYIN_WORDS.slice().sort(function (a, b) { return b[0].length - a[0].length; });
    var result = "";
    var latin = "";
    var i = 0;
    function flushLatin() {
      if (latin) {
        result += (result ? " " : "") + latin;
        latin = "";
      }
    }
    while (i < text.length) {
      var wordMatch = null;
      for (var w = 0; w < words.length; w += 1) {
        if (text.slice(i, i + words[w][0].length) === words[w][0]) {
          wordMatch = words[w];
          break;
        }
      }
      if (wordMatch) {
        flushLatin();
        result += (result ? " " : "") + wordMatch[1];
        i += wordMatch[0].length;
        continue;
      }
      var char = text.charAt(i);
      if (/[A-Za-z0-9]/.test(char)) {
        latin += char;
        i += 1;
        continue;
      }
      flushLatin();
      if (/[\u3400-\u9fff]/.test(char)) {
        if (lookup[char]) result += lookup[char];
        else result += char;
      } else if (char === "·" || char === "-" || char === "/" || /\s/.test(char)) {
        if (result && !/\s$/.test(result)) result += " ";
      }
      i += 1;
    }
    flushLatin();
    return cleanEnglishName(result);
  }

  function autoEnglishName(name) {
    var text = String(name || "").trim();
    if (!text) return "";
    var exact = AUTO_EN_EXACT[text] || getSampleEnglishLookup()[text];
    if (exact) return cleanEnglishName(exact);
    if (!/[\u3400-\u9fff]/.test(text)) return cleanEnglishName(text);
    var suffixes = AUTO_EN_SUFFIXES.slice().sort(function (a, b) { return b[0].length - a[0].length; });
    for (var s = 0; s < suffixes.length; s += 1) {
      var zh = suffixes[s][0];
      var en = suffixes[s][1];
      if (!text.endsWith(zh)) continue;
      var prefix = text.slice(0, text.length - zh.length);
      var direction = "";
      var directionKey = "";
      if (AUTO_EN_DIRECTION_SUFFIXES[zh]) {
        Object.keys(AUTO_EN_DIRECTIONS).forEach(function (key) {
          if (!direction && key.length <= prefix.length && prefix.slice(-key.length) === key) {
            direction = AUTO_EN_DIRECTIONS[key];
            directionKey = key;
          }
        });
      }
      if (directionKey) prefix = prefix.slice(0, prefix.length - directionKey.length);
      var base = prefix ? pinyinText(prefix) : "";
      var parts = [];
      if (base) parts.push(base);
      if (direction) parts.push(direction);
      parts.push(en);
      return cleanEnglishName(parts.join(" ")).slice(0, 72);
    }
    return pinyinText(text).slice(0, 72);
  }

  function getLine(lineId) {
    return project.lines.find(function (line) { return line.id === lineId; }) || null;
  }

  function getStation(stationId) {
    return project.stations.find(function (station) { return station.id === stationId; }) || null;
  }

  function getVirtualNode(nodeId) {
    return (project.virtualNodes || []).find(function (node) { return node.id === nodeId; }) || null;
  }

  function getTextBox(boxId) {
    return (project.textBoxes || []).find(function (box) { return box.id === boxId; }) || null;
  }

  function linesForStation(stationId) {
    return project.lines.filter(function (line) {
      return line.stations.indexOf(stationId) !== -1;
    });
  }

  function visibleLinesForStation(stationId) {
    return linesForStation(stationId).filter(function (line) {
      return line.visible !== false;
    });
  }

  function countInterchanges() {
    return project.stations.filter(function (station) {
      return stationService(station, linesForStation(station.id)).transferLineCount > 1;
    }).length;
  }

  function getTheme() {
    return THEMES[project.theme] || THEMES.paper;
  }

  function getSelectedLine() {
    if (!ui.selection || ui.selection.type !== "line") return null;
    return getLine(ui.selection.id);
  }

  function getSelectedStation() {
    if (!ui.selection || ui.selection.type !== "station") return null;
    return getStation(ui.selection.id);
  }

  function getSelectedVirtual() {
    if (!ui.selection || ui.selection.type !== "virtual") return null;
    return getVirtualNode(ui.selection.id);
  }

  function getSelectedTextBox() {
    if (!ui.selection || ui.selection.type !== "textbox") return null;
    return getTextBox(ui.selection.id);
  }

  function currentLine() {
    var line = getLine(ui.activeLineId);
    if (line) return line;
    return project.lines[0] || null;
  }

  function lineNodeEntries(line) {
    if (Array.isArray(line.nodes)) {
      if (line.nodes.length || !line.stations.length) return line.nodes;
    }
    return line.stations.map(function (stationId) {
      return { type: "station", id: stationId };
    });
  }

  function lineAllPoints(line) {
    var points = [];
    lineNodeEntries(line).forEach(function (entry) {
      if (!entry || !entry.id) return;
      if (entry.type === "station") {
        var station = getStation(entry.id);
        if (station) points.push({ x: station.x, y: station.y, station: true, virtual: false, nodeType: "station", id: station.id, ref: station });
      } else if (entry.type === "virtual") {
        var virtual = getVirtualNode(entry.id);
        if (virtual) points.push({ x: virtual.x, y: virtual.y, station: false, virtual: true, nodeType: "virtual", id: virtual.id, ref: virtual });
      }
    });
    return points;
  }

  function lineHasVirtualNodes(line) {
    return lineNodeEntries(line).some(function (entry) { return entry.type === "virtual"; });
  }

  function lineVirtualNodes(line) {
    return lineNodeEntries(line).filter(function (entry) { return entry.type === "virtual"; }).map(function (entry) {
      return getVirtualNode(entry.id);
    }).filter(Boolean);
  }

  function syncLineStationsFromNodes(line) {
    var nodes = [];
    var seenNodes = {};
    var stations = [];
    var seenStations = {};
    lineNodeEntries(line).forEach(function (entry) {
      if (!entry || !entry.id) return;
      if (entry.type === "station" && !getStation(entry.id)) return;
      if (entry.type === "virtual" && !getVirtualNode(entry.id)) return;
      if (entry.type !== "station" && entry.type !== "virtual") return;
      var key = entry.type + ":" + entry.id;
      if (seenNodes[key]) return;
      seenNodes[key] = true;
      nodes.push({ type: entry.type, id: entry.id });
      if (entry.type === "station" && !seenStations[entry.id]) {
        seenStations[entry.id] = true;
        stations.push(entry.id);
      }
    });
    line.nodes = nodes;
    line.stations = stations;
  }

  function lineContainsVirtual(line, nodeId) {
    return lineNodeEntries(line).some(function (entry) {
      return entry.type === "virtual" && entry.id === nodeId;
    });
  }

  function ensureLineNodes(line) {
    line.nodes = lineNodeEntries(line).map(function (entry) {
      return { type: entry.type, id: entry.id };
    });
    syncLineStationsFromNodes(line);
    return line.nodes;
  }

  function appendStationToLine(line, stationId) {
    ensureLineNodes(line);
    if (!getStation(stationId)) return;
    line.nodes.push({ type: "station", id: stationId });
    syncLineStationsFromNodes(line);
  }

  function removeStationFromLinePath(line, stationId) {
    ensureLineNodes(line);
    line.nodes = line.nodes.filter(function (entry) {
      return !(entry.type === "station" && entry.id === stationId);
    });
    syncLineStationsFromNodes(line);
  }

  function linePathPoints(line) {
    return line.stations.map(getStation).filter(Boolean);
  }
  function neighborInThroughDirection(line, stationId, direction) {
    if (!line || !Array.isArray(line.stations)) return null;
    var index = line.stations.indexOf(stationId);
    if (index === -1) return null;
    var neighborIndex;
    if (line.loop) {
      neighborIndex = direction === "start" ? index - 1 : index + 1;
      if (neighborIndex < 0) neighborIndex = line.stations.length - 1;
      if (neighborIndex >= line.stations.length) neighborIndex = 0;
    } else {
      neighborIndex = direction === "start" ? index - 1 : index + 1;
    }
    if (neighborIndex < 0 || neighborIndex >= line.stations.length) return null;
    return getStation(line.stations[neighborIndex]);
  }

  function throughIntervalPath(line, stationId, neighborId) {
    var segments = buildLineSegmentPaths(line);
    var direct = segments.find(function (entry) {
      return entry.from && entry.to && entry.from.id === stationId && entry.to.id === neighborId;
    });
    if (direct) return { d: direct.d, reverse: false };
    var reverse = segments.find(function (entry) {
      return entry.from && entry.to && entry.from.id === neighborId && entry.to.id === stationId;
    });
    if (reverse) return { d: reverse.d, reverse: true };
    var station = getStation(stationId);
    var neighbor = getStation(neighborId);
    if (!station || !neighbor) return null;
    return {
      d: "M " + formatNumber(station.x) + " " + formatNumber(station.y) + " L " + formatNumber(neighbor.x) + " " + formatNumber(neighbor.y),
      reverse: false
    };
  }

  function throughArrowsMarkup(theme) {
    var parts = [];
    var segmentCache = {};
    function cachedIntervalPath(line, stationId, neighborId) {
      var key = line.id + "|" + stationId + "|" + neighborId;
      if (!Object.prototype.hasOwnProperty.call(segmentCache, key)) {
        segmentCache[key] = throughIntervalPath(line, stationId, neighborId);
      }
      return segmentCache[key];
    }
    project.lines.forEach(function (line) {
      if (line.visible === false || line.loop) return;
      var configs = lineThroughConfigs(line);
      if (!configs.length) return;
      configs.forEach(function (config) {
        var currentIndex = config.endpoint === "start" ? 1 : line.stations.length - 2;
        var currentNeighbor = getStation(line.stations[currentIndex]);
        var targetNeighbor = neighborInThroughDirection(config.target, config.station.id, config.direction);
        if (!currentNeighbor || !targetNeighbor) return;
        var currentSegment = cachedIntervalPath(line, config.station.id, currentNeighbor.id);
        var targetSegment = cachedIntervalPath(config.target, config.station.id, targetNeighbor.id);
        if (!currentSegment || !targetSegment) return;
        var label = "贯通运行：" + displayLineName(line) + " " + (config.endpoint === "start" ? "起点" : "终点") + " " + displayStationName(config.station) + " → " + displayLineName(config.target) + " " + throughDirectionLabel(config.target, config.direction);
        parts.push('<g class="through-node" data-line-id="' + escapeXml(line.id) + '" data-endpoint="' + config.endpoint + '" data-target-line-id="' + escapeXml(config.target.id) + '" aria-label="' + escapeXml(label) + '">');
        parts.push('<title>' + escapeXml(label) + '</title>');
        function arrowMarkup(segment, color, width, className) {
          return '<g class="through-arrow ' + className + '" data-through-width="' + formatNumber(width) + '" data-through-path="' +
            escapeXml(segment.d) + '" data-through-reverse="' + (segment.reverse ? "true" : "false") +
            '" data-through-color="' + escapeXml(color) + '" data-through-halo="' + escapeXml(theme.bg) + '">' +
            '<path class="through-arrow-shape" fill="none"></path>' +
            '</g>';
        }
        // The target interval carries the current line's colour.
        parts.push(arrowMarkup(targetSegment, line.color, config.target.width, "is-on-target"));
        // The current interval carries the target line's colour.
        parts.push(arrowMarkup(currentSegment, config.target.color, line.width, "is-on-current"));
        parts.push('</g>');
      });
    });
    return parts.length ? '<g class="through-arrow-layer">' + parts.join("") + '</g>' : "";
  }

  function hydrateThroughArrows(root) {
    if (!root || !root.querySelectorAll || !document.body) return;
    var arrows = Array.prototype.slice.call(root.querySelectorAll(".through-arrow[data-through-path]"));
    if (!arrows.length) return;
    var ns = "http://www.w3.org/2000/svg";
    var measureSvg = document.createElementNS(ns, "svg");
    measureSvg.setAttribute("width", "0");
    measureSvg.setAttribute("height", "0");
    measureSvg.style.cssText = "position:absolute;left:-10000px;top:0;width:0;height:0;overflow:hidden;pointer-events:none;";
    var measurePath = document.createElementNS(ns, "path");
    measureSvg.appendChild(measurePath);
    document.body.appendChild(measureSvg);
    try {
      arrows.forEach(function (arrow) {
        var pathData = arrow.getAttribute("data-through-path");
        var reverse = arrow.getAttribute("data-through-reverse") === "true";
        var color = arrow.getAttribute("data-through-color") || getTheme().ink;
        var halo = arrow.getAttribute("data-through-halo") || getTheme().bg;
        if (!pathData) return;
        measurePath.setAttribute("d", pathData);
        var total;
        try { total = measurePath.getTotalLength(); } catch (error) { return; }
        if (!Number.isFinite(total) || total <= 2) return;
        var width = Number(arrow.getAttribute("data-through-width")) || LINE_TYPES.standard.defaultWidth;
        var length = Math.min(19 + 1.2 * width, total * .68);
        var headLength = Math.min(2.7 + width * .37, length * .36);
        var shaftHalf = clamp(width * .115, .72, 1.6);
        var headHalf = clamp(width * .34, 1.9, 4.3);
        if (length <= headLength + 2) return;
        function sample(distance) {
          var point = measurePath.getPointAtLength(reverse ? total - distance : distance);
          return { x: point.x, y: point.y };
        }
        var baseDistance = length - headLength;
        var steps = Math.max(10, Math.ceil(baseDistance / 3));
        var centers = [];
        for (var i = 0; i <= steps; i += 1) {
          centers.push(sample(baseDistance * i / steps));
        }
        var left = [];
        var right = [];
        centers.forEach(function (point, index) {
          var before = centers[Math.max(0, index - 1)];
          var after = centers[Math.min(centers.length - 1, index + 1)];
          var dx = after.x - before.x;
          var dy = after.y - before.y;
          var magnitude = Math.hypot(dx, dy) || 1;
          var nx = -dy / magnitude;
          var ny = dx / magnitude;
          left.push({ x: point.x + nx * shaftHalf, y: point.y + ny * shaftHalf });
          right.push({ x: point.x - nx * shaftHalf, y: point.y - ny * shaftHalf });
        });
        var base = centers[centers.length - 1];
        var tip = sample(length);
        var previous = base;
        var tx = tip.x - previous.x;
        var ty = tip.y - previous.y;
        var tMagnitude = Math.hypot(tx, ty) || 1;
        var tipNx = -ty / tMagnitude;
        var tipNy = tx / tMagnitude;
        var leftWing = { x: base.x + tipNx * headHalf, y: base.y + tipNy * headHalf };
        var rightWing = { x: base.x - tipNx * headHalf, y: base.y - tipNy * headHalf };
        var innerRight = right[right.length - 1];
        var d = "M " + formatNumber(left[0].x) + " " + formatNumber(left[0].y);
        for (var l = 1; l < left.length; l += 1) {
          d += " L " + formatNumber(left[l].x) + " " + formatNumber(left[l].y);
        }
        d += " L " + formatNumber(leftWing.x) + " " + formatNumber(leftWing.y);
        d += " L " + formatNumber(tip.x) + " " + formatNumber(tip.y);
        d += " L " + formatNumber(rightWing.x) + " " + formatNumber(rightWing.y);
        d += " L " + formatNumber(innerRight.x) + " " + formatNumber(innerRight.y);
        for (var r = right.length - 2; r >= 0; r -= 1) {
          d += " L " + formatNumber(right[r].x) + " " + formatNumber(right[r].y);
        }
        d += " Z";
        var shape = arrow.querySelector(".through-arrow-shape");
        if (!shape) return;
        shape.setAttribute("d", d);
        shape.setAttribute("fill", color);
        shape.setAttribute("stroke", halo);
        shape.setAttribute("stroke-width", "1.6");
        shape.setAttribute("paint-order", "stroke fill");
        shape.setAttribute("stroke-linejoin", "miter");
      });
    } finally {
      measureSvg.remove();
    }
  }

  function lineEndpointStation(line, endpoint) {
    if (!line || !Array.isArray(line.stations) || line.stations.length < 2) return null;
    return getStation(endpoint === "start" ? line.stations[0] : line.stations[line.stations.length - 1]);
  }

  function availableThroughDirections(targetLine, stationId) {
    if (!targetLine || !Array.isArray(targetLine.stations)) return [];
    var index = targetLine.stations.indexOf(stationId);
    if (index === -1) return [];
    if (targetLine.loop) return ["start", "end"];
    var directions = [];
    if (index > 0) directions.push("start");
    if (index < targetLine.stations.length - 1) directions.push("end");
    return directions;
  }

  function throughDirectionLabel(targetLine, direction) {
    if (!targetLine) return "";
    if (targetLine.loop) return direction === "start" ? "顺时针" : "逆时针";
    var terminalId = direction === "start" ? targetLine.stations[0] : targetLine.stations[targetLine.stations.length - 1];
    var terminal = getStation(terminalId);
    return "往 " + (terminal ? displayStationName(terminal) : "终点") + " 方向";
  }

  function lineThroughConfigs(line) {
    if (!line || line.loop || !Array.isArray(line.stations) || line.stations.length < 2) return [];
    var source = line.throughService && typeof line.throughService === "object" ? line.throughService : {};
    var configs = [];
    ["start", "end"].forEach(function (endpoint) {
      var config = source[endpoint];
      if (!config) return;
      var station = lineEndpointStation(line, endpoint);
      var target = getLine(config.lineId);
      if (!station || !target || target.id === line.id) return;
      if (target.stations.indexOf(station.id) === -1) return;
      if (availableThroughDirections(target, station.id).indexOf(config.direction) === -1) return;
      configs.push({
        endpoint: endpoint,
        station: station,
        target: target,
        direction: config.direction,
        config: config
      });
    });
    return configs;
  }


  function lineIntervalPairs(line) {
    var stations = linePathPoints(line);
    var pairs = [];
    var i;
    for (i = 0; i < stations.length - 1; i += 1) {
      pairs.push({ from: stations[i], to: stations[i + 1], index: i });
    }
    if (line.loop && stations.length > 2) {
      pairs.push({ from: stations[stations.length - 1], to: stations[0], index: stations.length - 1 });
    }
    return pairs;
  }

  function lineNodeKey(node) {
    var type = node && node.nodeType ? node.nodeType : (node && node.virtual ? "virtual" : "station");
    return type + ":" + String(node && node.id || "");
  }

  function lineIntervalKey(from, to) {
    var a = lineNodeKey(from);
    var b = lineNodeKey(to);
    return a < b ? a + "~" + b : b + "~" + a;
  }

  function lineNodeIntervals(line) {
    var nodes = lineAllPoints(line);
    var intervals = [];
    for (var i = 0; i < nodes.length - 1; i += 1) {
      intervals.push({ from: nodes[i], to: nodes[i + 1], index: i, closing: false });
    }
    if (line.loop && nodes.length > 2) {
      intervals.push({ from: nodes[nodes.length - 1], to: nodes[0], index: nodes.length - 1, closing: true });
    }
    return intervals;
  }

  function lineIntervalStyle(line, interval) {
    var key = lineIntervalKey(interval.from, interval.to);
    var value = line && line.intervalStyles ? line.intervalStyles[key] : "";
    return LINE_STYLES[value] ? value : line.pathStyle;
  }

  function lineUniformIntervalStyle(line) {
    var intervals = lineNodeIntervals(line);
    if (!intervals.length) return line.pathStyle;
    var first = lineIntervalStyle(line, intervals[0]);
    return intervals.every(function (interval) {
      return lineIntervalStyle(line, interval) === first;
    }) ? first : null;
  }

  function lineHasMixedIntervalStyles(line) {
    return lineUniformIntervalStyle(line) === null;
  }

  function normaliseLineIntervalStyles(value) {
    var result = {};
    if (!value || typeof value !== "object" || Array.isArray(value)) return result;
    Object.keys(value).forEach(function (key) {
      var style = String(value[key] || "");
      if (style === "orthogonalRotated") style = "diagonal90";
      if (!LINE_STYLES[style]) return;
      result[String(key)] = style;
    });
    return result;
  }

  function lineSegmentEntries(line) {
    return line && Array.isArray(line.segments) ? line.segments : [];
  }

  function findSegmentEntry(line, fromId, toId) {
    return lineSegmentEntries(line).find(function (entry) {
      return (entry.from === fromId && entry.to === toId) ||
        (entry.from === toId && entry.to === fromId);
    }) || null;
  }

  function segmentStatusFor(line, fromId, toId) {
    var entry = findSegmentEntry(line, fromId, toId);
    return {
      elevated: Boolean(entry && entry.elevated),
      unopened: Boolean(entry && entry.unopened)
    };
  }

  function lineHasStyledSegments(line) {
    return lineSegmentEntries(line).some(function (entry) {
      return entry.elevated === true || entry.unopened === true;
    });
  }

  function lineHasUnopenedElements(line) {
    if (!line) return false;
    if (lineSegmentEntries(line).some(function (entry) { return entry.unopened === true; })) return true;
    return line.stations.some(function (stationId) {
      var station = getStation(stationId);
      return station && station.unopened === true;
    });
  }

  function lineIsFullyUnopened(line) {
    var pairs = lineIntervalPairs(line);
    if (!pairs.length) return false;
    return pairs.every(function (pair) {
      return segmentStatusFor(line, pair.from.id, pair.to.id).unopened;
    });
  }

  function nextLineDefaults() {
    var existingCodes = {};
    var usedColors = {};
    project.lines.forEach(function (line) {
      existingCodes[String(line.code || "").trim()] = true;
      usedColors[String(line.color || "").toLowerCase()] = true;
    });
    var candidate = 1;
    while (existingCodes[String(candidate)] && candidate < 999) candidate += 1;
    var matchingPreset = LINE_COLOR_PRESETS.find(function (preset) {
      return preset.line === String(candidate) && !usedColors[preset.color.toLowerCase()];
    });
    var color = matchingPreset ? matchingPreset.color : LINE_COLORS.find(function (candidateColor) {
      return !usedColors[candidateColor.toLowerCase()];
    });
    if (!color) color = LINE_COLORS[project.lines.length % LINE_COLORS.length];
    return {
      code: String(candidate),
      name: candidate + "号线",
      color: color
    };
  }

  function lineLayerValue(line, fallbackIndex) {
    var value = Number(line && line.layer);
    return Number.isFinite(value) ? value : fallbackIndex;
  }

  function orderedLinesByLayer() {
    return project.lines.map(function (line, index) {
      return { line: line, index: index, layer: lineLayerValue(line, index) };
    }).sort(function (a, b) {
      if (a.layer !== b.layer) return a.layer - b.layer;
      return a.index - b.index;
    }).map(function (entry) { return entry.line; });
  }

  function nextLineLayer() {
    var maxLayer = -1;
    project.lines.forEach(function (line, index) {
      maxLayer = Math.max(maxLayer, lineLayerValue(line, index));
    });
    return Math.round((maxLayer + 1) * 10) / 10;
  }

  function normaliseLineType(type) {
    return typeof type === "string" && Object.prototype.hasOwnProperty.call(LINE_TYPES, type) ? type : "standard";
  }

  function lineTypeWidthScale(type) {
    return LINE_TYPES[type].defaultWidth / LINE_TYPES.standard.defaultWidth;
  }

  function lineWidthPercent(line) {
    return Math.round((line.width - LINE_MIN_WIDTH) / (LINE_TYPES[line.type].maxWidth - LINE_MIN_WIDTH) * 100);
  }

  function addLine(options) {
    var type = normaliseLineType(options.type);
    var line = {
      id: uid("line"),
      code: String(options.code || ""),
      name: String(options.name || ""),
      color: isHexColor(options.color) ? options.color : LINE_COLORS[0],
      type: type,
      width: LINE_TYPES[type].defaultWidth,
      pathStyle: "rounded",
      intervalStyles: {},
      loop: false,
      visible: true,
      layer: nextLineLayer(),
      stations: [],
      nodes: [],
      segments: [],
      tagCount: 0,
      tagOffsets: [],
      throughService: { start: null, end: null }
    };
    project.lines.push(line);
    project.routeLegendOrder.push(line.id);
    return line;
  }

  function ensureActiveLine() {
    var line = currentLine();
    if (line) {
      ui.activeLineId = line.id;
      return line;
    }
    var defaults = nextLineDefaults();
    line = addLine(defaults);
    ui.activeLineId = line.id;
    return line;
  }

  /* ---------- Project validation ---------- */

  // Legend positions refer to stable line IDs. Layer order and track geometry stay independent.
  function normaliseLegendOrder(order, lines) {
    var remaining = new Set(lines.map(function (line) { return line.id; }));
    var ids = [];
    if (Array.isArray(order)) {
      order.forEach(function (value) {
        if (typeof value !== "string" && typeof value !== "number") return;
        var id = String(value);
        if (remaining.delete(id)) ids.push(id);
      });
    }
    return ids.concat(Array.from(remaining));
  }

  function normaliseThroughService(value) {
    var result = { start: null, end: null };
    if (!value || typeof value !== "object") return result;
    ["start", "end"].forEach(function (endpoint) {
      var entry = value[endpoint];
      if (!entry || typeof entry !== "object") return;
      var lineId = String(entry.lineId || "");
      var direction = String(entry.direction || "");
      if (!lineId || (direction !== "start" && direction !== "end")) return;
      result[endpoint] = { lineId: lineId, direction: direction };
    });
    return result;
  }

  function normaliseTagOffset(value, limit) {
    if (!value || typeof value !== "object") return null;
    var x = Number(value.x);
    var y = Number(value.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    limit = limit || 2000;
    return {
      x: clamp(Math.round(x * 10) / 10, -limit, limit),
      y: clamp(Math.round(y * 10) / 10, -limit, limit)
    };
  }

  function lineTagCount(line) {
    return clamp(Math.round(Number(line && line.tagCount) || 0), 0, MAX_LINE_TAGS);
  }

  function normaliseLineTagOffsets(value, count) {
    var offsets = [];
    var limit = clamp(Math.round(Number(count) || 0), 0, MAX_LINE_TAGS);
    if (Array.isArray(value)) {
      for (var i = 0; i < limit; i += 1) {
        offsets[i] = normaliseTagOffset(value[i]);
      }
    }
    return offsets;
  }

  function normaliseProject(raw) {
    if (!raw || typeof raw !== "object") throw new Error("文件内容不是有效的工程数据。");
    var source = raw.project && typeof raw.project === "object" ? raw.project : raw;
    if (!Array.isArray(source.stations) || !Array.isArray(source.lines)) {
      throw new Error("工程缺少 stations 或 lines 数组。");
    }
    if (source.stations.length > MAX_STATIONS) throw new Error("车站数量超过 " + MAX_STATIONS + "，无法载入。");
    if (source.lines.length > MAX_LINES) throw new Error("线路数量超过 " + MAX_LINES + "，无法载入。");
    var legacyCanvas = !(Number(source.formatVersion) >= 2);
    var coordinateShiftX = legacyCanvas ? -ART_W / 2 : 0;
    var coordinateShiftY = legacyCanvas ? -ART_H / 2 : 0;

    var stations = [];
    var stationIds = {};
    source.stations.forEach(function (item, index) {
      if (!item || typeof item !== "object") return;
      var id = item.id == null ? uid("station") : String(item.id);
      if (!id) id = uid("station");
      if (stationIds[id]) id = uid("station");
      stationIds[id] = true;
      var x = Number(item.x);
      var y = Number(item.y);
      if (!Number.isFinite(x)) x = -600 + (index % 8) * 120;
      if (!Number.isFinite(y)) y = -240 + Math.floor(index / 8) * 120;
      x += coordinateShiftX;
      y += coordinateShiftY;
      var label = String(item.label || "auto");
      if (label !== "free" && LABEL_DIRECTIONS.indexOf(label) === -1) label = "auto";
      var labelAlign = String(item.labelAlign || "auto");
      if (LABEL_ALIGNS.indexOf(labelAlign) === -1) labelAlign = "auto";
      var labelDx = Number(item.labelDx);
      var labelDy = Number(item.labelDy);
      if (!Number.isFinite(labelDx)) labelDx = 0;
      if (!Number.isFinite(labelDy)) labelDy = 0;
      var iconKeys = [];
      var seenIconKeys = {};
      var rawIconKeys = Array.isArray(item.icons) ? item.icons : (item.icon ? [item.icon] : []);
      rawIconKeys.forEach(function (iconKey) {
        var key = String(iconKey || "");
        if (!STATION_ICON_TYPES[key] || seenIconKeys[key]) return;
        seenIconKeys[key] = true;
        iconKeys.push(key);
      });
      var iconOffsets = {};
      if (item.iconOffsets && typeof item.iconOffsets === "object") {
        iconKeys.forEach(function (iconKey) {
          var offset = normaliseTagOffset(item.iconOffsets[iconKey]);
          if (offset) iconOffsets[iconKey] = offset;
        });
        var mergeOffset = normaliseTagOffset(item.iconOffsets.merge);
        if (mergeOffset) iconOffsets.merge = mergeOffset;
      }
      var iconMerge = String(item.iconMerge || "separate");
      if (["separate", "horizontal", "vertical"].indexOf(iconMerge) === -1) iconMerge = "separate";
      var externalRailways = [];
      var externalIds = {};
      if (Array.isArray(item.externalRailways)) {
        item.externalRailways.slice(0, MAX_EXTERNAL_RAILWAYS).forEach(function (rail, railIndex) {
          if (!rail || typeof rail !== "object") return;
          var railId = String(rail.id || uid("external"));
          if (externalIds[railId]) railId = uid("external");
          externalIds[railId] = true;
          externalRailways.push({
            id: railId,
            code: String(rail.code == null ? "" : rail.code).slice(0, 12),
            color: isHexColor(rail.color) ? String(rail.color).toUpperCase() : LINE_COLOR_PRESETS[railIndex % LINE_COLOR_PRESETS.length].color
          });
        });
      }
      stations.push({
        id: id,
        name: String(item.name == null ? "" : item.name).slice(0, 48),
        en: String(item.en == null ? "" : item.en).slice(0, 72),
        x: clamp(Math.round(x * 10) / 10, WORLD_MIN, WORLD_MAX),
        y: clamp(Math.round(y * 10) / 10, WORLD_MIN, WORLD_MAX),
        label: label,
        labelAlign: labelAlign,
        labelDx: clamp(Math.round(labelDx * 10) / 10, -2000, 2000),
        labelDy: clamp(Math.round(labelDy * 10) / 10, -2000, 2000),
        icons: iconKeys,
        iconOffsets: iconOffsets,
        iconMerge: iconMerge,
        railIconStyle: validRailStyle(item.railIconStyle) ? item.railIconStyle : null,
        externalRailways: externalRailways,
        plainTransfer: item.plainTransfer === true,
        district: String(item.district == null ? "" : item.district).slice(0, 32),
        districtOffset: normaliseTagOffset(item.districtOffset),
        unopened: item.unopened === true,
        passing: item.passing === true,
        passingOffset: normaliseTagOffset(item.passingOffset, WORLD_EXTENT),
        visible: item.visible !== false
      });
    });

    var virtualNodes = [];
    var virtualIds = {};
    if (Array.isArray(source.virtualNodes)) {
      source.virtualNodes.slice(0, MAX_VIRTUAL_NODES).forEach(function (item) {
        if (!item || typeof item !== "object") return;
        var virtualId = item.id == null ? uid("virtual") : String(item.id);
        if (!virtualId) virtualId = uid("virtual");
        if (virtualIds[virtualId]) virtualId = uid("virtual");
        var vx = Number(item.x);
        var vy = Number(item.y);
        if (!Number.isFinite(vx) || !Number.isFinite(vy)) return;
        vx += coordinateShiftX;
        vy += coordinateShiftY;
        virtualIds[virtualId] = true;
        virtualNodes.push({
          id: virtualId,
          x: clamp(Math.round(vx * 10) / 10, WORLD_MIN, WORLD_MAX),
          y: clamp(Math.round(vy * 10) / 10, WORLD_MIN, WORLD_MAX)
        });
      });
    }

    var textBoxes = [];
    var textBoxIds = {};
    if (Array.isArray(source.textBoxes)) {
      source.textBoxes.slice(0, MAX_TEXT_BOXES).forEach(function (item) {
        if (!item || typeof item !== "object") return;
        var textBoxId = item.id == null ? uid("text") : String(item.id);
        if (!textBoxId) textBoxId = uid("text");
        if (textBoxIds[textBoxId]) textBoxId = uid("text");
        var tx = Number(item.x);
        var ty = Number(item.y);
        if (!Number.isFinite(tx) || !Number.isFinite(ty)) return;
        tx += coordinateShiftX;
        ty += coordinateShiftY;
        var fontSize = Number(item.fontSize);
        if (!Number.isFinite(fontSize)) fontSize = 20;
        textBoxIds[textBoxId] = true;
        textBoxes.push({
          id: textBoxId,
          text: String(item.text == null ? "" : item.text).slice(0, 800),
          x: clamp(Math.round(tx * 10) / 10, WORLD_MIN, WORLD_MAX),
          y: clamp(Math.round(ty * 10) / 10, WORLD_MIN, WORLD_MAX),
          fontSize: clamp(Math.round(fontSize * 10) / 10, 8, 96),
          font: TEXT_BOX_FONTS[item.font] ? item.font : "default",
          color: isHexColor(item.color) ? String(item.color).toUpperCase() : null
        });
      });
    }

    var transferLinks = [];
    var transferLinkIds = {};
    var transferPairs = {};
    if (Array.isArray(source.transferLinks)) {
      source.transferLinks.slice(0, MAX_TRANSFER_LINKS).forEach(function (item) {
        if (!item || typeof item !== "object") return;
        var from = String(item.from || "");
        var to = String(item.to || "");
        if (!stationIds[from] || !stationIds[to] || from === to) return;
        var pairKey = from < to ? from + "::" + to : to + "::" + from;
        if (transferPairs[pairKey]) return;
        var linkId = item.id == null ? uid("transfer") : String(item.id);
        if (!linkId) linkId = uid("transfer");
        if (transferLinkIds[linkId]) linkId = uid("transfer");
        transferLinkIds[linkId] = true;
        transferPairs[pairKey] = true;
        transferLinks.push({
          id: linkId,
          from: from,
          to: to,
          kind: item.kind === "passage" ? "passage" : "virtual"
        });
      });
    }

    var lines = [];
    var lineIds = {};
    source.lines.forEach(function (item, index) {
      if (!item || typeof item !== "object") return;
      var id = item.id == null ? uid("line") : String(item.id);
      if (!id) id = uid("line");
      if (lineIds[id]) id = uid("line");
      lineIds[id] = true;
      var color = isHexColor(item.color) ? String(item.color).toUpperCase() : LINE_COLORS[index % LINE_COLORS.length];
      var style = String(item.pathStyle || "rounded");
      if (style === "orthogonalRotated") style = "diagonal90";
      if (!LINE_STYLES[style]) style = "rounded";
      var intervalStyles = normaliseLineIntervalStyles(item.intervalStyles);
      var seen = {};
      var members = [];
      if (Array.isArray(item.stations)) {
        item.stations.forEach(function (stationId) {
          var key = String(stationId);
          if (!stationIds[key] || seen[key]) return;
          seen[key] = true;
          members.push(key);
        });
      }
      var lineType = normaliseLineType(item.type);
      var width = item.width == null ? NaN : Number(item.width);
      if (!Number.isFinite(width)) width = LINE_TYPES[lineType].defaultWidth;
      var segments = [];
      var segmentPairs = {};
      if (Array.isArray(item.segments)) {
        item.segments.forEach(function (entry) {
          if (!entry || typeof entry !== "object") return;
          var from = String(entry.from || "");
          var to = String(entry.to || "");
          if (!seen[from] || !seen[to] || from === to) return;
          var elevated = entry.elevated === true;
          var unopened = entry.unopened === true;
          if (!elevated && !unopened) return;
          var pairKey = from < to ? from + "::" + to : to + "::" + from;
          if (segmentPairs[pairKey]) return;
          segmentPairs[pairKey] = true;
          segments.push({ from: from, to: to, elevated: elevated, unopened: unopened });
        });
      }
      var nodes = [];
      var nodeSeen = {};
      if (Array.isArray(item.nodes)) {
        item.nodes.forEach(function (entry) {
          if (!entry || typeof entry !== "object") return;
          var type = entry.type === "virtual" ? "virtual" : (entry.type === "station" ? "station" : "");
          var nodeId = String(entry.id || "");
          if (!type || !nodeId) return;
          if (type === "station" && !seen[nodeId]) return;
          if (type === "virtual" && !virtualIds[nodeId]) return;
          var nodeKey = type + ":" + nodeId;
          if (nodeSeen[nodeKey]) return;
          nodeSeen[nodeKey] = true;
          nodes.push({ type: type, id: nodeId });
        });
      }
      members.forEach(function (stationId) {
        var nodeKey = "station:" + stationId;
        if (nodeSeen[nodeKey]) return;
        nodeSeen[nodeKey] = true;
        nodes.push({ type: "station", id: stationId });
      });
      var orderedStations = nodes.filter(function (node) {
        return node.type === "station";
      }).map(function (node) { return node.id; });
      var layer = Number(item.layer);
      if (!Number.isFinite(layer)) layer = index;
      var loop = item.loop === true;
      var explicitTagCount = Number(item.tagCount);
      var tagCount;
      if (Number.isFinite(explicitTagCount)) {
        tagCount = clamp(Math.round(explicitTagCount), 0, MAX_LINE_TAGS);
      } else {
        var legacyOffsets = normaliseTagOffset(item.tagStart) || normaliseTagOffset(item.tagEnd);
        tagCount = !loop && (source.showLineTags === true || (source.showLineTags == null && legacyOffsets)) ? 2 : 0;
      }
      var tagOffsets = normaliseLineTagOffsets(item.tagOffsets, tagCount);
      if (tagCount >= 2 && !tagOffsets.some(Boolean)) {
        tagOffsets[0] = normaliseTagOffset(item.tagStart);
        tagOffsets[1] = normaliseTagOffset(item.tagEnd);
      }
      lines.push({
        id: id,
        code: String(item.code == null ? String(index + 1) : item.code).slice(0, 8),
        name: String(item.name == null ? "" : item.name).slice(0, 40),
        color: color,
        type: lineType,
        width: Math.round(clamp(width, LINE_MIN_WIDTH, LINE_TYPES[lineType].maxWidth) * 10) / 10,
        pathStyle: style,
        intervalStyles: intervalStyles,
        loop: loop,
        visible: item.visible !== false,
        layer: Math.round(layer * 10) / 10,
        stations: orderedStations,
        nodes: nodes,
        segments: segments,
        tagCount: tagCount,
        tagOffsets: tagOffsets,
        throughService: normaliseThroughService(item.throughService)
      });
    });

    var hasNewComponentLayout = Object.prototype.hasOwnProperty.call(source, "statsOffset") ||
      Object.prototype.hasOwnProperty.call(source, "routeLegendOffset") ||
      Object.prototype.hasOwnProperty.call(source, "notesLegendOffset");
    var oldTitleOffset = normaliseTagOffset(source.titleOffset);
    var oldLegendOffset = normaliseTagOffset(source.legendOffset);
    var titleOffset = normaliseTagOffset(source.titleOffset);
    var statsOffset = hasNewComponentLayout ? normaliseTagOffset(source.statsOffset) : oldTitleOffset;
    var routeLegendOffset = hasNewComponentLayout ? normaliseTagOffset(source.routeLegendOffset) : oldLegendOffset;
    var notesLegendOffset = hasNewComponentLayout ? normaliseTagOffset(source.notesLegendOffset) : oldLegendOffset;
    var contentOffset = { x: 0, y: 0 };
    if (source.contentOffset && Number.isFinite(Number(source.contentOffset.x)) && Number.isFinite(Number(source.contentOffset.y))) {
      contentOffset = {
        x: Math.round(Number(source.contentOffset.x) * 100) / 100,
        y: Math.round(Number(source.contentOffset.y) * 100) / 100
      };
    }
    var titleFontSize = Number(source.titleFontSize);
    var subtitleFontSize = Number(source.subtitleFontSize);
    var statsFontSize = Number(source.statsFontSize);
    var routeLegendFontSize = Number(source.routeLegendFontSize);
    var routeLegendColumns = Number(source.routeLegendColumns);
    var noteLegendFontSize = Number(source.noteLegendFontSize);
    var noteLegendColumns = Number(source.noteLegendColumns);
    if (!Number.isFinite(titleFontSize)) titleFontSize = 48;
    if (!Number.isFinite(subtitleFontSize)) subtitleFontSize = 10.5;
    if (!Number.isFinite(statsFontSize)) statsFontSize = 20;
    if (!Number.isFinite(routeLegendFontSize)) routeLegendFontSize = 11;
    if (!Number.isFinite(routeLegendColumns)) routeLegendColumns = 2;
    if (!Number.isFinite(noteLegendFontSize)) noteLegendFontSize = 10;
    if (!Number.isFinite(noteLegendColumns)) noteLegendColumns = 2;
    var subtitleAlign = String(source.subtitleAlign || "left");
    if (["left", "center", "right"].indexOf(subtitleAlign) === -1) subtitleAlign = "left";
    var statsLayout = String(source.statsLayout || "horizontal");
    if (statsLayout !== "vertical") statsLayout = "horizontal";
    var hasNewComponentVisibility = Object.prototype.hasOwnProperty.call(source, "showStats") ||
      Object.prototype.hasOwnProperty.call(source, "showRouteLegend") ||
      Object.prototype.hasOwnProperty.call(source, "showNotesLegend");
    var showTitle = source.showTitle !== false;
    var showStats = hasNewComponentVisibility ? source.showStats !== false : showTitle;
    var showRouteLegend = hasNewComponentVisibility ? source.showRouteLegend !== false : source.showLegend !== false;
    var showNotesLegend = hasNewComponentVisibility ? source.showNotesLegend !== false : source.showLegend !== false;

    var result = {
      formatVersion: 2,
      title: String(source.title == null ? "" : source.title).slice(0, 80),
      subtitle: String(source.subtitle == null ? "" : source.subtitle).slice(0, 140),
      theme: THEMES[source.theme] ? source.theme : "paper",
      railIconStyle: validRailStyle(source.railIconStyle) ? source.railIconStyle : "china",
      showGrid: source.showGrid !== false,
      snap: source.snap !== false,
      bilingual: source.bilingual !== false,
      showTitle: showTitle,
      showStats: showStats,
      showRouteLegend: showRouteLegend,
      showNotesLegend: showNotesLegend,
      titleFontSize: clamp(Math.round(titleFontSize * 10) / 10, 24, 84),
      subtitleFontSize: clamp(Math.round(subtitleFontSize * 10) / 10, 7, 28),
      subtitleAlign: subtitleAlign,
      statsFontSize: clamp(Math.round(statsFontSize * 10) / 10, 10, 40),
      statsLayout: statsLayout,
      routeLegendFontSize: clamp(Math.round(routeLegendFontSize * 10) / 10, 7, 22),
      routeLegendColumns: clamp(Math.round(routeLegendColumns), 1, MAX_LINES),
      routeLegendOrder: normaliseLegendOrder(source.routeLegendOrder, lines),
      noteLegendFontSize: clamp(Math.round(noteLegendFontSize * 10) / 10, 7, 22),
      noteLegendColumns: clamp(Math.round(noteLegendColumns), 1, MAX_STATIONS),
      titleOffset: titleOffset,
      statsOffset: statsOffset,
      routeLegendOffset: routeLegendOffset,
      notesLegendOffset: notesLegendOffset,
      contentOffset: { x: 0, y: 0 },
      virtualNodes: virtualNodes,
      textBoxes: textBoxes,
      transferLinks: transferLinks,
      lines: lines,
      stations: stations
    };
    if (!result.title) result.title = "未命名线网";
    return result;
  }

  /* ---------- History and project loading ---------- */

  function snapshot() {
    return JSON.stringify(project);
  }

  function updateHistoryButtons() {
    if (!el.undoButton || !el.redoButton) return;
    var pendingEdit = ui.fieldBaseline !== null && ui.fieldBaseline !== snapshot();
    var canUndo = undoStack.length > 0 || pendingEdit;
    var canRedo = redoStack.length > 0 && !pendingEdit;
    el.undoButton.disabled = !canUndo;
    el.redoButton.disabled = !canRedo;
    if (el.menuUndo) el.menuUndo.disabled = !canUndo;
    if (el.menuRedo) el.menuRedo.disabled = !canRedo;
  }

  function recordBefore(before) {
    if (!before) return false;
    var current = snapshot();
    if (before === current) return false;
    undoStack.push(before);
    if (undoStack.length > HISTORY_LIMIT) undoStack.shift();
    redoStack.length = 0;
    updateHistoryButtons();
    return true;
  }

  function reconcileUi() {
    if (ui.selection) {
      if (ui.selection.type === "line" && !getLine(ui.selection.id)) ui.selection = null;
      else if (ui.selection.type === "station" && !getStation(ui.selection.id)) ui.selection = null;
      else if (ui.selection.type === "virtual" && !getVirtualNode(ui.selection.id)) ui.selection = null;
      else if (ui.selection.type === "textbox" && !getTextBox(ui.selection.id)) ui.selection = null;
    }
    if (!getLine(ui.activeLineId)) {
      ui.activeLineId = project.lines[0] ? project.lines[0].id : null;
    }
    if (ui.selection && ui.selection.type === "line") ui.activeLineId = ui.selection.id;
  }

  function applyProject(nextProject) {
    project = normaliseProject(nextProject);
    reconcileUi();
    renderAll();
    scheduleSave();
  }

  function undo() {
    if (!undoStack.length) return;
    var current = snapshot();
    var previous = undoStack.pop();
    redoStack.push(current);
    try {
      project = normaliseProject(JSON.parse(previous));
    } catch (error) {
      showToast("撤销记录损坏，无法恢复。", "error");
      return;
    }
    reconcileUi();
    updateHistoryButtons();
    renderAllPreserveScroll();
    scheduleSave();
    closeMenus();
  }

  function redo() {
    if (!redoStack.length) return;
    var current = snapshot();
    var next = redoStack.pop();
    undoStack.push(current);
    if (undoStack.length > HISTORY_LIMIT) undoStack.shift();
    try {
      project = normaliseProject(JSON.parse(next));
    } catch (error) {
      showToast("重做记录损坏，无法恢复。", "error");
      return;
    }
    reconcileUi();
    updateHistoryButtons();
    renderAllPreserveScroll();
    scheduleSave();
    closeMenus();
  }

  /* ---------- Geometry ---------- */

  function samePoint(a, b) {
    return Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;
  }

  function octilinearPoints(a, b) {
    var dx = b.x - a.x;
    var dy = b.y - a.y;
    var absX = Math.abs(dx);
    var absY = Math.abs(dy);
    if (absX < 0.01 || absY < 0.01 || Math.abs(absX - absY) < 0.5) {
      return [];
    }
    if (absX > absY) {
      return [{ x: b.x - Math.sign(dx) * absY, y: a.y, elbow: true }];
    }
    return [{ x: a.x, y: b.y - Math.sign(dy) * absX, elbow: true }];
  }

  function orthogonalPoints(a, b) {
    var dx = b.x - a.x;
    var dy = b.y - a.y;
    if (Math.abs(dx) < 0.01 || Math.abs(dy) < 0.01) return [];
    if (Math.abs(dx) >= Math.abs(dy)) {
      return [{ x: b.x, y: a.y, elbow: true }];
    }
    return [{ x: a.x, y: b.y, elbow: true }];
  }

  function orthogonalFlippedPoints(a, b) {
    var dx = b.x - a.x;
    var dy = b.y - a.y;
    if (Math.abs(dx) < 0.01 || Math.abs(dy) < 0.01) return [];
    if (Math.abs(dx) >= Math.abs(dy)) {
      return [{ x: a.x, y: b.y, elbow: true }];
    }
    return [{ x: b.x, y: a.y, elbow: true }];
  }

  function octilinearFlippedPoints(a, b) {
    var dx = b.x - a.x;
    var dy = b.y - a.y;
    var absX = Math.abs(dx);
    var absY = Math.abs(dy);
    if (absX < 0.01 || absY < 0.01 || Math.abs(absX - absY) < 0.5) return [];
    if (absX > absY) {
      return [{ x: a.x + Math.sign(dx) * absY, y: b.y, elbow: true }];
    }
    return [{ x: b.x, y: a.y + Math.sign(dy) * absX, elbow: true }];
  }

  function rotateFrame45(point, inverse) {
    if (inverse) {
      return {
        x: (point.x + point.y) * Math.SQRT1_2,
        y: (-point.x + point.y) * Math.SQRT1_2
      };
    }
    return {
      x: (point.x - point.y) * Math.SQRT1_2,
      y: (point.x + point.y) * Math.SQRT1_2
    };
  }

  function diagonalMidsFromFrame(a, b, flipped) {
    var rotatedA = rotateFrame45(a, flipped);
    var rotatedB = rotateFrame45(b, flipped);
    var mids = orthogonalPoints(rotatedA, rotatedB);
    return mids.map(function (mid) {
      var point = rotateFrame45(mid, !flipped);
      return { x: point.x, y: point.y, elbow: true };
    });
  }

  function routeFamily(style) {
    if (style === "orthogonal" || style === "orthogonalFlip") return "orthogonal";
    if (style === "diagonal90" || style === "diagonal90Flip") return "diagonal90";
    return "rounded";
  }

  function routeIsFlipped(style) {
    return style === "roundedFlip" || style === "orthogonalFlip" || style === "diagonal90Flip";
  }

  function isDiagonal90Style(style) {
    return style === "diagonal90" || style === "diagonal90Flip";
  }

  function routeMidsForStyle(style, a, b) {
    if (style === "orthogonal") return orthogonalPoints(a, b);
    if (style === "orthogonalFlip") return orthogonalFlippedPoints(a, b);
    if (style === "roundedFlip") return octilinearFlippedPoints(a, b);
    if (style === "diagonal90") return diagonalMidsFromFrame(a, b, false);
    if (style === "diagonal90Flip") return diagonalMidsFromFrame(a, b, true);
    return octilinearPoints(a, b);
  }


  /* ---------- Station-smooth 45°/90° routing ---------- */

  var ROUTE_MIN_SEGMENT = 12;
  var ROUTE_BEND_COST = 18;
  var ROUTE_NATURAL_BONUS = 3;
  var ROUTE_SMOOTH_GAP_COST = 10000;
  var ROUTE_EPSILON = 0.000001;

  var ROUTE_DIRECTIONS_45 = [
    { x: 1, y: 0 },
    { x: Math.SQRT1_2, y: Math.SQRT1_2 },
    { x: 0, y: 1 },
    { x: -Math.SQRT1_2, y: Math.SQRT1_2 },
    { x: -1, y: 0 },
    { x: -Math.SQRT1_2, y: -Math.SQRT1_2 },
    { x: 0, y: -1 },
    { x: Math.SQRT1_2, y: -Math.SQRT1_2 }
  ];

  var ROUTE_DIRECTIONS_90 = [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 0, y: -1 }
  ];

  function cross2(a, b) {
    return a.x * b.y - a.y * b.x;
  }

  function dot2(a, b) {
    return a.x * b.x + a.y * b.y;
  }

  function routeDirections(style) {
    return style === "orthogonal" ? ROUTE_DIRECTIONS_90 : ROUTE_DIRECTIONS_45;
  }

  function routeStartDirectionIndex(points, style) {
    var directions = routeDirections(style);
    var dx = points[1].x - points[0].x;
    var dy = points[1].y - points[0].y;
    var bestIndex = 0;
    var bestDot = -Infinity;
    directions.forEach(function (direction, index) {
      var dot = dx * direction.x + dy * direction.y;
      if (dot > bestDot) {
        bestDot = dot;
        bestIndex = index;
      }
    });
    return bestIndex;
  }

  function routeSegmentLength(points) {
    var length = 0;
    for (var i = 1; i < points.length; i += 1) {
      length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    }
    return length;
  }

  function naturalRouteStart(style, dx, dy) {
    if (style === "orthogonal") {
      if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 0 : 2;
      return dy >= 0 ? 1 : 3;
    }
    if (Math.abs(dx) > Math.abs(dy) + ROUTE_EPSILON) return dx >= 0 ? 0 : 4;
    if (Math.abs(dy) > Math.abs(dx) + ROUTE_EPSILON) return dy >= 0 ? 2 : 6;
    if (Math.abs(dx) < ROUTE_EPSILON) return 0;
    if (dx > 0) return dy > 0 ? 1 : 7;
    return dy > 0 ? 5 : 3;
  }

  function flippedRouteStart(style, dx, dy) {
    if (Math.abs(dx) < ROUTE_EPSILON || Math.abs(dy) < ROUTE_EPSILON) return null;
    if (style === "orthogonal") {
      if (Math.abs(dx) >= Math.abs(dy)) return dy >= 0 ? 1 : 3;
      return dx >= 0 ? 0 : 2;
    }
    if (dx > 0) return dy > 0 ? 1 : 7;
    return dy > 0 ? 5 : 3;
  }

  function solveTwoDirectionRoute(V, d1, d2) {
    var det = cross2(d1, d2);
    if (Math.abs(det) < ROUTE_EPSILON) return null;
    var l1 = cross2(V, d2) / det;
    var l2 = cross2(d1, V) / det;
    if (!Number.isFinite(l1) || !Number.isFinite(l2)) return null;
    if (l1 < ROUTE_MIN_SEGMENT || l2 < ROUTE_MIN_SEGMENT) return null;
    return { l1: l1, l2: l2 };
  }

  function solveThreeDirectionRoute(V, d1, d2, d3) {
    var det13 = cross2(d1, d3);
    var l1;
    var l2;
    var l3;

    if (Math.abs(det13) > ROUTE_EPSILON) {
      var a1 = -cross2(d2, d3) / det13;
      var b1 = cross2(V, d3) / det13;
      var a3 = cross2(d2, d1) / det13;
      var b3 = -cross2(V, d1) / det13;
      var low = ROUTE_MIN_SEGMENT;
      var high = Infinity;

      function applyLengthBound(a, b) {
        if (Math.abs(a) < ROUTE_EPSILON) {
          if (b < ROUTE_MIN_SEGMENT) low = Infinity;
          return;
        }
        var root = (ROUTE_MIN_SEGMENT - b) / a;
        if (a > 0) low = Math.max(low, root);
        else high = Math.min(high, root);
      }

      applyLengthBound(a1, b1);
      applyLengthBound(a3, b3);
      if (!Number.isFinite(low) || high < low) return null;

      var cap = Math.max(80, Math.hypot(V.x, V.y) * 0.85);
      var upper = Math.min(high, low + cap);
      l2 = low + (upper - low) * 0.5;
      if (!Number.isFinite(l2)) return null;
      l1 = a1 * l2 + b1;
      l3 = a3 * l2 + b3;
    } else {
      var denom = cross2(d2, d1);
      if (Math.abs(denom) < ROUTE_EPSILON) return null;
      l2 = cross2(V, d1) / denom;
      if (!Number.isFinite(l2) || l2 < ROUTE_MIN_SEGMENT) return null;
      var qx = V.x - l2 * d2.x;
      var qy = V.y - l2 * d2.y;
      var target = qx * d1.x + qy * d1.y;
      var direction = dot2(d3, d1) >= 0 ? 1 : -1;
      if (direction > 0) {
        if (target <= ROUTE_MIN_SEGMENT * 2) return null;
        l1 = target / 2;
        l3 = target / 2;
      } else {
        var extra = Math.max(ROUTE_MIN_SEGMENT, Math.abs(target) * 0.35);
        if (target >= 0) {
          l3 = extra;
          l1 = target + l3;
        } else {
          l1 = extra;
          l3 = l1 - target;
        }
      }
    }

    if (!Number.isFinite(l1) || !Number.isFinite(l2) || !Number.isFinite(l3)) return null;
    if (l1 < ROUTE_MIN_SEGMENT - ROUTE_EPSILON || l2 < ROUTE_MIN_SEGMENT - ROUTE_EPSILON || l3 < ROUTE_MIN_SEGMENT - ROUTE_EPSILON) return null;
    return { l1: l1, l2: l2, l3: l3 };
  }

  function addSegmentRouteCandidate(list, style, A, B, points, startIndex, endIndex, flip) {
    if (!points || points.length < 2) return;
    var length = routeSegmentLength(points);
    if (!Number.isFinite(length) || length <= 0) return;
    var bends = points.length - 2;
    var score = length + bends * ROUTE_BEND_COST;
    var dx = B.x - A.x;
    var dy = B.y - A.y;
    var naturalStart = naturalRouteStart(style, dx, dy);
    if (bends > 0) {
      var flippedStart = flip ? flippedRouteStart(style, dx, dy) : null;
      if (flippedStart == null) {
        if (bends === 1 && startIndex !== naturalStart) score += ROUTE_NATURAL_BONUS;
      } else if (startIndex === naturalStart) {
        score += 600;
      } else if (startIndex !== flippedStart) {
        score += ROUTE_NATURAL_BONUS;
      }
    }
    for (var i = 1; i < points.length - 1; i += 1) {
      if (points[i].x < WORLD_MIN || points[i].x > WORLD_MAX || points[i].y < WORLD_MIN || points[i].y > WORLD_MAX) {
        score += 160;
      }
    }
    list.push({
      start: startIndex,
      end: endIndex,
      points: points,
      length: length,
      bends: bends,
      score: score
    });
  }

  function buildSegmentRouteCandidates(style, A, B, flip) {
    var directions = routeDirections(style);
    var count = directions.length;
    var V = { x: B.x - A.x, y: B.y - A.y };
    var list = [];

    directions.forEach(function (direction, index) {
      if (Math.abs(cross2(V, direction)) < ROUTE_EPSILON) {
        var directLength = dot2(V, direction);
        if (directLength > 0.01) {
          addSegmentRouteCandidate(list, style, A, B, [
            { x: A.x, y: A.y },
            { x: B.x, y: B.y }
          ], index, index, flip);
        }
      }
    });

    for (var i = 0; i < count; i += 1) {
      for (var firstStep = -1; firstStep <= 1; firstStep += 2) {
        var j = (i + firstStep + count) % count;
        var two = solveTwoDirectionRoute(V, directions[i], directions[j]);
        if (!two) continue;
        addSegmentRouteCandidate(list, style, A, B, [
          { x: A.x, y: A.y },
          { x: A.x + directions[i].x * two.l1, y: A.y + directions[i].y * two.l1 },
          { x: B.x, y: B.y }
        ], i, j, flip);
      }
    }

    for (var i2 = 0; i2 < count; i2 += 1) {
      for (var s1 = -1; s1 <= 1; s1 += 2) {
        var j2 = (i2 + s1 + count) % count;
        for (var s2 = -1; s2 <= 1; s2 += 2) {
          var k2 = (j2 + s2 + count) % count;
          var three = solveThreeDirectionRoute(V, directions[i2], directions[j2], directions[k2]);
          if (!three) continue;
          var p1 = {
            x: A.x + directions[i2].x * three.l1,
            y: A.y + directions[i2].y * three.l1
          };
          var p2 = {
            x: p1.x + directions[j2].x * three.l2,
            y: p1.y + directions[j2].y * three.l2
          };
          addSegmentRouteCandidate(list, style, A, B, [
            { x: A.x, y: A.y },
            p1,
            p2,
            { x: B.x, y: B.y }
          ], i2, k2, flip);
        }
      }
    }

    var byPair = {};
    list.forEach(function (candidate) {
      var key = candidate.start + ":" + candidate.end;
      if (!byPair[key] || candidate.score < byPair[key].score) byPair[key] = candidate;
    });
    return Object.keys(byPair).map(function (key) { return byPair[key]; });
  }

  function solveSmoothRoutePointsFromNodes(nodes, style, flip, avoidStart) {
    if (nodes.length < 2) return null;
    var intervalOptions = [];
    for (var i = 0; i < nodes.length - 1; i += 1) {
      var options = buildSegmentRouteCandidates(style, nodes[i], nodes[i + 1], flip);
      if (!options.length) return null;
      intervalOptions.push(options);
    }
    if (avoidStart != null) {
      var flippedOptions = intervalOptions[0].filter(function (candidate) { return candidate.start !== avoidStart; });
      if (flippedOptions.length) intervalOptions[0] = flippedOptions;
    }

    var layers = [];
    var first = {};
    intervalOptions[0].forEach(function (candidate) {
      var key = String(candidate.end);
      if (!first[key] || candidate.score < first[key].cost) {
        first[key] = { cost: candidate.score, prev: null, candidate: candidate };
      }
    });
    layers.push(first);
    var previous = first;

    for (var index = 1; index < intervalOptions.length; index += 1) {
      var next = {};
      intervalOptions[index].forEach(function (candidate) {
        Object.keys(previous).forEach(function (previousState) {
          var previousRecord = previous[previousState];
          var gap = Number(previousState) === candidate.start ? 0 : ROUTE_SMOOTH_GAP_COST;
          var total = previousRecord.cost + candidate.score + gap;
          var key = String(candidate.end);
          if (!next[key] || total < next[key].cost) {
            next[key] = {
              cost: total,
              prev: previousState,
              candidate: candidate
            };
          }
        });
      });
      if (!Object.keys(next).length) return null;
      layers.push(next);
      previous = next;
    }

    var bestState = null;
    var bestCost = Infinity;
    Object.keys(previous).forEach(function (state) {
      if (previous[state].cost < bestCost) {
        bestCost = previous[state].cost;
        bestState = state;
      }
    });
    if (bestState === null) return null;

    var chosen = new Array(intervalOptions.length);
    var state = bestState;
    for (var layerIndex = layers.length - 1; layerIndex >= 0; layerIndex -= 1) {
      var record = layers[layerIndex][state];
      if (!record) return null;
      chosen[layerIndex] = record.candidate;
      state = record.prev;
    }

    var startNode = nodes[0];
    var result = [{
      x: startNode.x,
      y: startNode.y,
      station: startNode.station === true,
      virtual: startNode.virtual === true,
      nodeType: startNode.nodeType,
      id: startNode.id
    }];
    for (var intervalIndex = 0; intervalIndex < chosen.length; intervalIndex += 1) {
      var candidate = chosen[intervalIndex];
      var targetNode = nodes[intervalIndex + 1];
      for (var pointIndex = 1; pointIndex < candidate.points.length; pointIndex += 1) {
        var point = candidate.points[pointIndex];
        var isStation = pointIndex === candidate.points.length - 1 && targetNode.station === true;
        var isVirtual = pointIndex === candidate.points.length - 1 && targetNode.virtual === true;
        result.push({
          x: point.x,
          y: point.y,
          station: isStation,
          virtual: isVirtual,
          nodeType: isStation || isVirtual ? targetNode.nodeType : undefined,
          id: isStation || isVirtual ? targetNode.id : undefined,
          elbow: !isStation && !isVirtual
        });
      }
    }
    return result;
  }

  function solveSmoothLoopPointsFromNodes(nodes, style, flip, avoidStart) {
    if (nodes.length < 3) return null;
    var n = nodes.length;
    var intervalOptions = [];
    for (var i = 0; i < n; i += 1) {
      var options = buildSegmentRouteCandidates(style, nodes[i], nodes[(i + 1) % n], flip);
      if (!options.length) return null;
      intervalOptions.push(options);
    }
    if (avoidStart != null) {
      var flippedLoopOptions = intervalOptions[0].filter(function (candidate) { return candidate.start !== avoidStart; });
      if (flippedLoopOptions.length) intervalOptions[0] = flippedLoopOptions;
    }

    var directionCount = routeDirections(style).length;
    var best = null;

    for (var startDir = 0; startDir < directionCount; startDir += 1) {
      var first = {};
      intervalOptions[0].forEach(function (candidate) {
        if (candidate.start !== startDir) return;
        var key = String(candidate.end);
        if (!first[key] || candidate.score < first[key].cost) {
          first[key] = { cost: candidate.score, prev: null, candidate: candidate };
        }
      });
      if (!Object.keys(first).length) continue;

      var layers = [first];
      var previous = first;
      var failed = false;
      for (var index = 1; index < n; index += 1) {
        var next = {};
        intervalOptions[index].forEach(function (candidate) {
          Object.keys(previous).forEach(function (previousState) {
            if (Number(previousState) !== candidate.start) return;
            var previousRecord = previous[previousState];
            var total = previousRecord.cost + candidate.score;
            var key = String(candidate.end);
            if (!next[key] || total < next[key].cost) {
              next[key] = { cost: total, prev: previousState, candidate: candidate };
            }
          });
        });
        if (!Object.keys(next).length) {
          failed = true;
          break;
        }
        layers.push(next);
        previous = next;
      }
      if (failed) continue;

      var finalRecord = previous[String(startDir)];
      if (!finalRecord) continue;
      if (!best || finalRecord.cost < best.cost) {
        best = {
          cost: finalRecord.cost,
          layers: layers,
          startDir: startDir
        };
      }
    }

    if (!best) return null;
    var chosen = new Array(n);
    var state = String(best.startDir);
    for (var layerIndex = n - 1; layerIndex >= 0; layerIndex -= 1) {
      var record = best.layers[layerIndex][state];
      if (!record) return null;
      chosen[layerIndex] = record.candidate;
      state = record.prev;
    }

    var startNode = nodes[0];
    var result = [{
      x: startNode.x,
      y: startNode.y,
      station: startNode.station === true,
      virtual: startNode.virtual === true,
      nodeType: startNode.nodeType,
      id: startNode.id
    }];
    for (var intervalIndex = 0; intervalIndex < chosen.length; intervalIndex += 1) {
      var candidate = chosen[intervalIndex];
      var targetNode = nodes[(intervalIndex + 1) % n];
      for (var pointIndex = 1; pointIndex < candidate.points.length; pointIndex += 1) {
        var point = candidate.points[pointIndex];
        var isStation = pointIndex === candidate.points.length - 1 && targetNode.station === true;
        var isVirtual = pointIndex === candidate.points.length - 1 && targetNode.virtual === true;
        result.push({
          x: point.x,
          y: point.y,
          station: isStation,
          virtual: isVirtual,
          nodeType: isStation || isVirtual ? targetNode.nodeType : undefined,
          id: isStation || isVirtual ? targetNode.id : undefined,
          elbow: !isStation && !isVirtual
        });
      }
    }
    return result;
  }

  function routePointsClosed(points) {
    return points.length > 2 && samePoint(points[0], points[points.length - 1]);
  }

  function buildSmoothRoutePointsFromNodes(nodes, style) {
    var family = routeFamily(style);
    var flip = routeIsFlipped(style);
    if (family === "diagonal90") {
      var rotatedNodes = nodes.map(function (node) {
        var rotated = rotateFrame45(node, false);
        return Object.assign({}, node, { x: rotated.x, y: rotated.y });
      });
      var rotatedResult = solveSmoothRoutePointsFromNodes(rotatedNodes, "orthogonal", false);
      if (!rotatedResult) return null;
      if (flip) {
        var alternateStart = routeStartDirectionIndex(rotatedResult, "orthogonal");
        var alternate = solveSmoothRoutePointsFromNodes(rotatedNodes, "orthogonal", false, alternateStart);
        if (alternate) rotatedResult = alternate;
      }
      return rotatedResult.map(function (node) {
        var restored = rotateFrame45(node, true);
        return Object.assign({}, node, { x: restored.x, y: restored.y });
      });
    }
    return solveSmoothRoutePointsFromNodes(nodes, family, flip);
  }

  function buildSmoothLoopPointsFromNodes(nodes, style) {
    var family = routeFamily(style);
    var flip = routeIsFlipped(style);
    if (family === "diagonal90") {
      var rotatedNodes = nodes.map(function (node) {
        var rotated = rotateFrame45(node, false);
        return Object.assign({}, node, { x: rotated.x, y: rotated.y });
      });
      var rotatedResult = solveSmoothLoopPointsFromNodes(rotatedNodes, "orthogonal", false);
      if (!rotatedResult) return null;
      if (flip) {
        var alternateStart = routeStartDirectionIndex(rotatedResult, "orthogonal");
        var alternate = solveSmoothLoopPointsFromNodes(rotatedNodes, "orthogonal", false, alternateStart);
        if (alternate) rotatedResult = alternate;
      }
      return rotatedResult.map(function (node) {
        var restored = rotateFrame45(node, true);
        return Object.assign({}, node, { x: restored.x, y: restored.y });
      });
    }
    return solveSmoothLoopPointsFromNodes(nodes, family, flip);
  }

  function buildSmoothRoutePoints(line, style) {
    return buildSmoothRoutePointsFromNodes(lineAllPoints(line), style);
  }

  function buildSmoothLoopPoints(line, style) {
    return buildSmoothLoopPointsFromNodes(lineAllPoints(line), style);
  }

  function pathPointsForLine(line) {
    var linePoints = lineAllPoints(line);
    if (linePoints.length < 2) return [];
    var points = [];
    if (line.pathStyle === "curved" || line.pathStyle === "straight") {
      linePoints.forEach(function (point) {
        points.push({
          x: point.x,
          y: point.y,
          station: point.station === true,
          virtual: point.virtual === true,
          nodeType: point.nodeType,
          id: point.id
        });
      });
      return points;
    }

    var smooth = line.loop && linePoints.length > 2 ? buildSmoothLoopPoints(line, line.pathStyle) : null;
    if (!smooth) smooth = buildSmoothRoutePoints(line, line.pathStyle);
    if (smooth && smooth.length > 1) return smooth;

    linePoints.forEach(function (point, index) {
      if (index === 0) {
        points.push({
          x: point.x,
          y: point.y,
          station: point.station === true,
          virtual: point.virtual === true,
          nodeType: point.nodeType,
          id: point.id
        });
      } else {
        var previous = linePoints[index - 1];
        var mids = routeMidsForStyle(line.pathStyle, previous, point);
        mids.forEach(function (mid) {
          if (samePoint(mid, previous) || samePoint(mid, point)) return;
          points.push({ x: mid.x, y: mid.y, station: false, virtual: false, elbow: true });
        });
        points.push({
          x: point.x,
          y: point.y,
          station: point.station === true,
          virtual: point.virtual === true,
          nodeType: point.nodeType,
          id: point.id
        });
      }
    });
    return points.filter(function (point, index, array) {
      return index === 0 || !samePoint(point, array[index - 1]);
    });
  }

  function formatNumber(value) {
    var rounded = Math.round(value * 10) / 10;
    return String(rounded);
  }

  function formatScale(value) {
    return String(Math.round(Number(value) * 100) / 100);
  }

  function unitVector(from, to) {
    var dx = to.x - from.x;
    var dy = to.y - from.y;
    var length = Math.sqrt(dx * dx + dy * dy) || 1;
    return { x: dx / length, y: dy / length };
  }

  function isCorner(previous, current, next) {
    var a = unitVector(previous, current);
    var b = unitVector(current, next);
    return Math.abs(a.x * b.y - a.y * b.x) > 0.01;
  }

  function roundedPolylinePath(points) {
    if (!points.length) return "";
    if (points.length === 1) {
      return "M " + formatNumber(points[0].x) + " " + formatNumber(points[0].y);
    }
    var d = "M " + formatNumber(points[0].x) + " " + formatNumber(points[0].y);
    for (var i = 1; i < points.length - 1; i += 1) {
      var previous = points[i - 1];
      var current = points[i];
      var next = points[i + 1];
      var canRound = current.elbow && isCorner(previous, current, next);
      if (!canRound) {
        d += " L " + formatNumber(current.x) + " " + formatNumber(current.y);
        continue;
      }
      var distPrev = Math.hypot(current.x - previous.x, current.y - previous.y);
      var distNext = Math.hypot(next.x - current.x, next.y - current.y);
      var radius = Math.min(28, distPrev * 0.45, distNext * 0.45);
      var vecIn = unitVector(previous, current);
      var vecOut = unitVector(current, next);
      var before = {
        x: current.x - vecIn.x * radius,
        y: current.y - vecIn.y * radius
      };
      var after = {
        x: current.x + vecOut.x * radius,
        y: current.y + vecOut.y * radius
      };
      d += " L " + formatNumber(before.x) + " " + formatNumber(before.y);
      d += " Q " + formatNumber(current.x) + " " + formatNumber(current.y) + " " + formatNumber(after.x) + " " + formatNumber(after.y);
    }
    var last = points[points.length - 1];
    d += " L " + formatNumber(last.x) + " " + formatNumber(last.y);
    return d;
  }

  function catmullRomPath(points) {
    if (points.length < 2) {
      return points.length ? "M " + formatNumber(points[0].x) + " " + formatNumber(points[0].y) : "";
    }
    var tension = 0.85;
    var d = "M " + formatNumber(points[0].x) + " " + formatNumber(points[0].y);
    for (var i = 0; i < points.length - 1; i += 1) {
      var p0 = points[i - 1] || points[i];
      var p1 = points[i];
      var p2 = points[i + 1];
      var p3 = points[i + 2] || points[i + 1];
      var cp1 = {
        x: p1.x + ((p2.x - p0.x) / 6) * tension,
        y: p1.y + ((p2.y - p0.y) / 6) * tension
      };
      var cp2 = {
        x: p2.x - ((p3.x - p1.x) / 6) * tension,
        y: p2.y - ((p3.y - p1.y) / 6) * tension
      };
      d += " C " + formatNumber(cp1.x) + " " + formatNumber(cp1.y) + " " + formatNumber(cp2.x) + " " + formatNumber(cp2.y) + " " + formatNumber(p2.x) + " " + formatNumber(p2.y);
    }
    return d;
  }

  function catmullRomClosedPath(points) {
    if (points.length < 3) return catmullRomPath(points);
    var tension = 0.85;
    var n = points.length;
    var d = "M " + formatNumber(points[0].x) + " " + formatNumber(points[0].y);
    for (var i = 0; i < n; i += 1) {
      var p0 = points[(i - 1 + n) % n];
      var p1 = points[i];
      var p2 = points[(i + 1) % n];
      var p3 = points[(i + 2) % n];
      var cp1 = {
        x: p1.x + ((p2.x - p0.x) / 6) * tension,
        y: p1.y + ((p2.y - p0.y) / 6) * tension
      };
      var cp2 = {
        x: p2.x - ((p3.x - p1.x) / 6) * tension,
        y: p2.y - ((p3.y - p1.y) / 6) * tension
      };
      d += " C " + formatNumber(cp1.x) + " " + formatNumber(cp1.y) + " " + formatNumber(cp2.x) + " " + formatNumber(cp2.y) + " " + formatNumber(p2.x) + " " + formatNumber(p2.y);
    }
    return d + " Z";
  }

  function catmullRomIntervalPath(points, index, closed) {
    var n = points.length;
    if (!closed && index >= n - 1) return "";
    var p0;
    var p1;
    var p2;
    var p3;
    if (closed) {
      p0 = points[(index - 1 + n) % n];
      p1 = points[index];
      p2 = points[(index + 1) % n];
      p3 = points[(index + 2) % n];
    } else {
      p0 = points[index - 1] || points[index];
      p1 = points[index];
      p2 = points[index + 1];
      p3 = points[index + 2] || p2;
    }
    if (!p2) return "";
    var tension = 0.85;
    var cp1 = {
      x: p1.x + ((p2.x - p0.x) / 6) * tension,
      y: p1.y + ((p2.y - p0.y) / 6) * tension
    };
    var cp2 = {
      x: p2.x - ((p3.x - p1.x) / 6) * tension,
      y: p2.y - ((p3.y - p1.y) / 6) * tension
    };
    return "M " + formatNumber(p1.x) + " " + formatNumber(p1.y) +
      " C " + formatNumber(cp1.x) + " " + formatNumber(cp1.y) +
      " " + formatNumber(cp2.x) + " " + formatNumber(cp2.y) +
      " " + formatNumber(p2.x) + " " + formatNumber(p2.y);
  }

  function intervalStyleIsPolyline(style) {
    return style !== "curved" && style !== "straight";
  }

  function intervalStylesSmooth(firstStyle, secondStyle) {
    if (firstStyle === "curved" || secondStyle === "curved") return true;
    if (firstStyle === "straight" || secondStyle === "straight") return false;
    var firstFamily = routeFamily(firstStyle);
    var secondFamily = routeFamily(secondStyle);
    if (firstFamily === "rounded" || secondFamily === "rounded") return true;
    return firstFamily === secondFamily;
  }

  function intervalDirectionsMatch(first, second) {
    return Boolean(first && second && first.x * second.x + first.y * second.y > 0.999);
  }

  function intervalEndpointDir(points, atEnd) {
    if (!points || points.length < 2) return { x: 1, y: 0 };
    if (atEnd) return unitVector(points[points.length - 2], points[points.length - 1]);
    return unitVector(points[0], points[1]);
  }

  function lineIntervalPolylineCandidates(interval, style) {
    var family = routeFamily(style);
    var flip = routeIsFlipped(style);
    var candidates;
    if (family === "diagonal90") {
      var rotatedFrom = rotateFrame45(interval.from, false);
      var rotatedTo = rotateFrame45(interval.to, false);
      candidates = buildSegmentRouteCandidates("orthogonal", rotatedFrom, rotatedTo, false);
      candidates.forEach(function (candidate) {
        candidate.points = candidate.points.map(function (point) {
          var restored = rotateFrame45(point, true);
          return { x: restored.x, y: restored.y, elbow: point.elbow === true };
        });
      });
      if (flip) {
        var referenceSide = 0;
        var referenceScore = Infinity;
        candidates.forEach(function (candidate) {
          if (!candidate.points || candidate.points.length < 3 || candidate.score >= referenceScore) return;
          var bend = candidate.points[1];
          var side = (interval.to.x - interval.from.x) * (bend.y - interval.from.y) -
            (interval.to.y - interval.from.y) * (bend.x - interval.from.x);
          if (Math.abs(side) < 0.01) return;
          referenceSide = side;
          referenceScore = candidate.score;
        });
        if (referenceSide !== 0) {
          candidates.forEach(function (candidate) {
            if (!candidate.points || candidate.points.length < 3) return;
            var bend = candidate.points[1];
            var side = (interval.to.x - interval.from.x) * (bend.y - interval.from.y) -
              (interval.to.y - interval.from.y) * (bend.x - interval.from.x);
            if (side * referenceSide > 0) candidate.score += 10000;
          });
        }
      }
    } else {
      candidates = buildSegmentRouteCandidates(family, interval.from, interval.to, flip);
    }
    var result = [];
    candidates.forEach(function (candidate) {
      if (!candidate.points || candidate.points.length < 2) return;
      var points = candidate.points.map(function (point, index) {
        return {
          x: point.x,
          y: point.y,
          elbow: index > 0 && index < candidate.points.length - 1 ? true : point.elbow === true
        };
      });
      points[0] = Object.assign({}, interval.from, { elbow: false });
      points[points.length - 1] = Object.assign({}, interval.to, { elbow: false });
      result.push({
        points: points,
        score: candidate.score,
        startDir: intervalEndpointDir(points, false),
        endDir: intervalEndpointDir(points, true)
      });
    });
    return result;
  }

  function lineIntervalFallbackCandidate(interval, style) {
    var points = [Object.assign({}, interval.from, { elbow: false })];
    var mids = routeMidsForStyle(style, interval.from, interval.to);
    mids.forEach(function (mid) {
      if (samePoint(mid, interval.from) || samePoint(mid, interval.to)) return;
      points.push({ x: mid.x, y: mid.y, elbow: true });
    });
    points.push(Object.assign({}, interval.to, { elbow: false }));
    return {
      points: points,
      score: routeSegmentLength(points),
      startDir: intervalEndpointDir(points, false),
      endDir: intervalEndpointDir(points, true)
    };
  }

  function buildLinePolylineRun(line, intervals, geoms, startIndex, endIndex) {
    var candidateLists = [];
    for (var i = startIndex; i <= endIndex; i += 1) {
      var style = lineIntervalStyle(line, intervals[i]);
      var candidates = lineIntervalPolylineCandidates(intervals[i], style);
      if (!candidates.length) candidates = [lineIntervalFallbackCandidate(intervals[i], style)];
      candidateLists.push(candidates);
    }
    var states = candidateLists[0].map(function (candidate) {
      return { cost: candidate.score, prev: -1, candidate: candidate };
    });
    var layers = [states];
    for (var intervalIndex = 1; intervalIndex < candidateLists.length; intervalIndex += 1) {
      var nextStates = [];
      candidateLists[intervalIndex].forEach(function (candidate) {
        var best = null;
        states.forEach(function (state, stateIndex) {
          if (!intervalDirectionsMatch(state.candidate.endDir, candidate.startDir)) return;
          if (!best || state.cost < best.cost) {
            best = { cost: state.cost, prev: stateIndex };
          }
        });
        if (!best) {
          states.forEach(function (state, stateIndex) {
            if (!best || state.cost < best.cost) {
              best = { cost: state.cost, prev: stateIndex };
            }
          });
          if (best) best.cost += 800;
        }
        if (!best) return;
        nextStates.push({ cost: best.cost + candidate.score, prev: best.prev, candidate: candidate });
      });
      if (!nextStates.length) {
        nextStates = candidateLists[intervalIndex].map(function (candidate) {
          return { cost: candidate.score, prev: -1, candidate: candidate };
        });
      }
      states = nextStates;
      layers.push(states);
    }
    var bestStateIndex = 0;
    for (var stateIndex = 1; stateIndex < states.length; stateIndex += 1) {
      if (states[stateIndex].cost < states[bestStateIndex].cost) bestStateIndex = stateIndex;
    }
    var chosen = [];
    var cursor = bestStateIndex;
    for (var cursorIndex = candidateLists.length - 1; cursorIndex >= 0; cursorIndex -= 1) {
      var record = layers[cursorIndex][cursor];
      if (!record) return;
      chosen[cursorIndex] = record.candidate;
      cursor = record.prev;
    }
    for (var resultIndex = 0; resultIndex < chosen.length; resultIndex += 1) {
      var intervalIndex2 = startIndex + resultIndex;
      var chosenCandidate = chosen[resultIndex];
      geoms[intervalIndex2] = {
        type: "polyline",
        style: lineIntervalStyle(line, intervals[intervalIndex2]),
        interval: intervals[intervalIndex2],
        points: chosenCandidate.points,
        startDir: chosenCandidate.startDir,
        endDir: chosenCandidate.endDir
      };
    }
  }

  function arcNodeTangent(nodes, nodeIndex, loop) {
    var count = nodes.length;
    var current = nodes[nodeIndex];
    var previous = nodeIndex > 0 ? nodes[nodeIndex - 1] : (loop ? nodes[count - 1] : null);
    var next = nodeIndex < count - 1 ? nodes[nodeIndex + 1] : (loop ? nodes[0] : null);
    if (previous && next) {
      var incoming = unitVector(previous, current);
      var outgoing = unitVector(current, next);
      var sum = { x: incoming.x + outgoing.x, y: incoming.y + outgoing.y };
      var length = Math.hypot(sum.x, sum.y);
      if (length > 0.01) return { x: sum.x / length, y: sum.y / length };
      return unitVector(previous, next);
    }
    if (next) return unitVector(current, next);
    if (previous) return unitVector(previous, current);
    return { x: 1, y: 0 };
  }

  function arcBoundaryTangent(line, intervals, geoms, nodes, nodeIndexByKey, intervalIndex, atStart) {
    var count = intervals.length;
    var otherIndex = atStart
      ? (intervalIndex > 0 ? intervalIndex - 1 : (line.loop ? count - 1 : -1))
      : (intervalIndex < count - 1 ? intervalIndex + 1 : (line.loop ? 0 : -1));
    if (otherIndex >= 0 && geoms[otherIndex] && geoms[otherIndex].type !== "arc") {
      return atStart ? geoms[otherIndex].endDir : geoms[otherIndex].startDir;
    }
    var interval = intervals[intervalIndex];
    var node = atStart ? interval.from : interval.to;
    var index = nodeIndexByKey[lineNodeKey(node)];
    if (index == null) return { x: 1, y: 0 };
    return arcNodeTangent(nodes, index, line.loop);
  }

  function buildArcIntervalGeometry(line, intervals, geoms, nodes, nodeIndexByKey, intervalIndex) {
    var interval = intervals[intervalIndex];
    var startDir = arcBoundaryTangent(line, intervals, geoms, nodes, nodeIndexByKey, intervalIndex, true);
    var endDir = arcBoundaryTangent(line, intervals, geoms, nodes, nodeIndexByKey, intervalIndex, false);
    var length = Math.hypot(interval.to.x - interval.from.x, interval.to.y - interval.from.y);
    var handle = Math.max(14, length * 0.34);
    return {
      type: "arc",
      style: lineIntervalStyle(line, interval),
      interval: interval,
      from: { x: interval.from.x, y: interval.from.y },
      to: { x: interval.to.x, y: interval.to.y },
      cp1: { x: interval.from.x + startDir.x * handle, y: interval.from.y + startDir.y * handle },
      cp2: { x: interval.to.x - endDir.x * handle, y: interval.to.y - endDir.y * handle },
      startDir: startDir,
      endDir: endDir
    };
  }

  function buildClosedPolylineRun(line, intervals, geoms) {
    var candidateLists = intervals.map(function (interval) {
      var style = lineIntervalStyle(line, interval);
      var candidates = lineIntervalPolylineCandidates(interval, style);
      if (!candidates.length) candidates = [lineIntervalFallbackCandidate(interval, style)];
      return candidates;
    });
    var best = null;
    var bestChosen = null;
    for (var firstIndex = 0; firstIndex < candidateLists[0].length; firstIndex += 1) {
      var firstCandidate = candidateLists[0][firstIndex];
      var states = [{ cost: firstCandidate.score, prev: -1, candidate: firstCandidate }];
      var layers = [states];
      for (var intervalIndex = 1; intervalIndex < candidateLists.length; intervalIndex += 1) {
        var nextStates = [];
        candidateLists[intervalIndex].forEach(function (candidate) {
          var bestPrev = null;
          states.forEach(function (state, stateIndex) {
            if (!intervalDirectionsMatch(state.candidate.endDir, candidate.startDir)) return;
            if (!bestPrev || state.cost < bestPrev.cost) bestPrev = { cost: state.cost, prev: stateIndex };
          });
          if (!bestPrev) {
            states.forEach(function (state, stateIndex) {
              if (!bestPrev || state.cost < bestPrev.cost) bestPrev = { cost: state.cost, prev: stateIndex };
            });
            if (bestPrev) bestPrev.cost += 800;
          }
          if (!bestPrev) return;
          nextStates.push({ cost: bestPrev.cost + candidate.score, prev: bestPrev.prev, candidate: candidate });
        });
        if (!nextStates.length) return;
        states = nextStates;
        layers.push(states);
      }
      var finalBest = null;
      var finalIndex = -1;
      states.forEach(function (state, stateIndex) {
        if (!intervalDirectionsMatch(state.candidate.endDir, firstCandidate.startDir)) return;
        if (!finalBest || state.cost < finalBest.cost) {
          finalBest = state;
          finalIndex = stateIndex;
        }
      });
      if (!finalBest) continue;
      var chosen = [];
      var cursor = finalIndex;
      for (var layerIndex = layers.length - 1; layerIndex >= 0; layerIndex -= 1) {
        var record = layers[layerIndex][cursor];
        if (!record) { chosen = []; break; }
        chosen[layerIndex] = record.candidate;
        cursor = record.prev;
      }
      if (chosen.length !== candidateLists.length) continue;
      if (!best || finalBest.cost < best.cost) {
        best = finalBest;
        bestChosen = chosen;
      }
    }
    if (!best || !bestChosen) return false;
    bestChosen.forEach(function (candidate, intervalIndex) {
      geoms[intervalIndex] = {
        type: "polyline",
        style: lineIntervalStyle(line, intervals[intervalIndex]),
        interval: intervals[intervalIndex],
        points: candidate.points,
        startDir: candidate.startDir,
        endDir: candidate.endDir
      };
    });
    return true;
  }

  function buildOrderedIntervalGeometries(line, intervals, geoms) {
    var index = 0;
    while (index < intervals.length) {
      var style = lineIntervalStyle(line, intervals[index]);
      if (!intervalStyleIsPolyline(style)) {
        index += 1;
        continue;
      }
      var runEnd = index;
      var previousStyle = style;
      while (runEnd + 1 < intervals.length) {
        var nextStyle = lineIntervalStyle(line, intervals[runEnd + 1]);
        if (!intervalStyleIsPolyline(nextStyle) || !intervalStylesSmooth(previousStyle, nextStyle)) break;
        previousStyle = nextStyle;
        runEnd += 1;
      }
      buildLinePolylineRun(line, intervals, geoms, index, runEnd);
      index = runEnd + 1;
    }
    intervals.forEach(function (interval, intervalIndex) {
      var intervalStyle = lineIntervalStyle(line, interval);
      if (intervalStyle !== "straight") return;
      var direction = unitVector(interval.from, interval.to);
      geoms[intervalIndex] = {
        type: "straight",
        style: intervalStyle,
        interval: interval,
        points: [Object.assign({}, interval.from, { elbow: false }), Object.assign({}, interval.to, { elbow: false })],
        startDir: direction,
        endDir: direction
      };
    });
    var nodes = lineAllPoints(line);
    var nodeIndexByKey = {};
    nodes.forEach(function (node, nodeIndex) {
      nodeIndexByKey[lineNodeKey(node)] = nodeIndex;
    });
    intervals.forEach(function (interval, intervalIndex) {
      if (lineIntervalStyle(line, interval) !== "curved") return;
      geoms[intervalIndex] = buildArcIntervalGeometry(line, intervals, geoms, nodes, nodeIndexByKey, intervalIndex);
    });
    return geoms;
  }

  function buildLineIntervalGeometriesRaw(line) {
    var intervals = lineNodeIntervals(line);
    var geoms = new Array(intervals.length);
    if (line.loop && intervals.length > 2) {
      var loopStyles = intervals.map(function (interval) { return lineIntervalStyle(line, interval); });
      var loopPolyline = loopStyles.every(intervalStyleIsPolyline);
      var loopSmooth = loopPolyline && loopStyles.every(function (style, index) {
        return intervalStylesSmooth(style, loopStyles[(index + 1) % loopStyles.length]);
      });
      if (loopSmooth && buildClosedPolylineRun(line, intervals, geoms)) return geoms;
      var breakIndex = -1;
      for (var boundaryIndex = 0; boundaryIndex < intervals.length; boundaryIndex += 1) {
        var firstStyle = loopStyles[boundaryIndex];
        var secondStyle = loopStyles[(boundaryIndex + 1) % loopStyles.length];
        if (!(intervalStyleIsPolyline(firstStyle) && intervalStyleIsPolyline(secondStyle) && intervalStylesSmooth(firstStyle, secondStyle))) {
          breakIndex = boundaryIndex;
          break;
        }
      }
      if (breakIndex >= 0) {
        var orderedIntervals = intervals.slice(breakIndex + 1).concat(intervals.slice(0, breakIndex + 1));
        var orderedGeoms = new Array(orderedIntervals.length);
        buildOrderedIntervalGeometries(line, orderedIntervals, orderedGeoms);
        orderedIntervals.forEach(function (interval, orderedIndex) {
          if (orderedGeoms[orderedIndex]) geoms[interval.index] = orderedGeoms[orderedIndex];
        });
        return geoms;
      }
    }
    return buildOrderedIntervalGeometries(line, intervals, geoms);
  }

  function pathDataForGeometryList(geoms, closeLoop) {
    var target = (geoms || []).filter(Boolean);
    if (!target.length) return "";
    var d = "";
    target.forEach(function (geom, index) {
      if (geom.type === "arc") {
        if (index === 0) d += "M " + formatNumber(geom.from.x) + " " + formatNumber(geom.from.y);
        d += " C " + formatNumber(geom.cp1.x) + " " + formatNumber(geom.cp1.y) +
          " " + formatNumber(geom.cp2.x) + " " + formatNumber(geom.cp2.y) +
          " " + formatNumber(geom.to.x) + " " + formatNumber(geom.to.y);
        return;
      }
      if (geom.type === "straight") {
        if (index === 0) {
          d += "M " + formatNumber(geom.points[0].x) + " " + formatNumber(geom.points[0].y);
        }
        d += " L " + formatNumber(geom.points[1].x) + " " + formatNumber(geom.points[1].y);
        return;
      }
      var polyline = roundedPolylinePath(geom.points);
      if (index === 0) d += polyline;
      else d += polyline.replace(/^M\s+[-\d.]+\s+[-\d.]+\s*/, "");
    });
    if (closeLoop) d += " Z";
    return d;
  }

  function lineSegmentPathData(line, geoms, nodes, from, to) {
    var nodeIndexByKey = {};
    nodes.forEach(function (node, index) { nodeIndexByKey[lineNodeKey(node)] = index; });
    var startIndex = nodeIndexByKey[lineNodeKey(from)];
    var endIndex = nodeIndexByKey[lineNodeKey(to)];
    if (startIndex == null || endIndex == null) return "";
    var slice = [];
    if (startIndex < endIndex) {
      for (var index = startIndex; index < endIndex; index += 1) {
        if (geoms[index]) slice.push(geoms[index]);
      }
    } else if (line.loop) {
      for (var wrapIndex = startIndex; wrapIndex < geoms.length; wrapIndex += 1) {
        if (geoms[wrapIndex]) slice.push(geoms[wrapIndex]);
      }
      for (var headIndex = 0; headIndex < endIndex; headIndex += 1) {
        if (geoms[headIndex]) slice.push(geoms[headIndex]);
      }
    }
    if (!slice.length) return "";
    return pathDataForGeometryList(slice, false);
  }

  function lineIntervalIndexAdjacentToStation(line, stationId, direction) {
    if (!line || !Array.isArray(line.stations)) return -1;
    var nodes = lineAllPoints(line);
    var stationIndex = -1;
    for (var i = 0; i < nodes.length; i += 1) {
      if (nodes[i].nodeType === "station" && nodes[i].id === stationId) {
        stationIndex = i;
        break;
      }
    }
    if (stationIndex === -1) return -1;
    var neighborIndex = direction === "start" ? stationIndex - 1 : stationIndex + 1;
    if (line.loop) {
      if (neighborIndex < 0) neighborIndex = nodes.length - 1;
      if (neighborIndex >= nodes.length) neighborIndex = 0;
    }
    if (neighborIndex < 0 || neighborIndex >= nodes.length) return -1;
    var firstKey = lineNodeKey(nodes[stationIndex]);
    var secondKey = lineNodeKey(nodes[neighborIndex]);
    var intervals = lineNodeIntervals(line);
    for (var j = 0; j < intervals.length; j += 1) {
      var fromKey = lineNodeKey(intervals[j].from);
      var toKey = lineNodeKey(intervals[j].to);
      if ((fromKey === firstKey && toKey === secondKey) || (fromKey === secondKey && toKey === firstKey)) return j;
    }
    return -1;
  }

  function throughOutwardTangent(geom, interval, stationId) {
    if (!geom || !interval) return null;
    var vector = null;
    if (interval.from && interval.from.id === stationId) {
      vector = geom.startDir;
    } else if (interval.to && interval.to.id === stationId) {
      vector = geom.endDir ? { x: -geom.endDir.x, y: -geom.endDir.y } : null;
    }
    if (!vector) return null;
    var length = Math.hypot(vector.x, vector.y);
    if (!length) return null;
    return { x: vector.x / length, y: vector.y / length };
  }

  function directionMatches(first, second) {
    if (!first || !second) return false;
    var length = Math.hypot(first.x, first.y) * Math.hypot(second.x, second.y);
    if (!length) return false;
    return (first.x * second.x + first.y * second.y) / length > 0.995;
  }

  function rerouteThroughInterval(geom, interval, station, desiredOutward, startsAtStation, style) {
    if (!geom || !interval || !station || !desiredOutward) return null;
    var incoming = { x: -desiredOutward.x, y: -desiredOutward.y };
    if (!intervalStyleIsPolyline(style)) {
      var startDir = startsAtStation ? desiredOutward : geom.startDir;
      var endDir = startsAtStation ? geom.endDir : incoming;
      if (!startDir || !endDir) return null;
      var length = Math.hypot(interval.to.x - interval.from.x, interval.to.y - interval.from.y);
      var handle = Math.max(14, length * 0.34);
      var cp1 = { x: interval.from.x + startDir.x * handle, y: interval.from.y + startDir.y * handle };
      var cp2 = { x: interval.to.x - endDir.x * handle, y: interval.to.y - endDir.y * handle };
      return {
        type: "arc",
        style: style,
        interval: interval,
        from: { x: interval.from.x, y: interval.from.y },
        to: { x: interval.to.x, y: interval.to.y },
        cp1: cp1,
        cp2: cp2,
        startDir: startDir,
        endDir: endDir
      };
    }
    var candidates = lineIntervalPolylineCandidates(interval, style);
    if (!candidates.length) return null;
    var filtered = candidates.filter(function (candidate) {
      if (startsAtStation) {
        return directionMatches(candidate.startDir, desiredOutward) && directionMatches(candidate.endDir, geom.endDir);
      }
      return directionMatches(candidate.startDir, geom.startDir) && directionMatches(candidate.endDir, incoming);
    });
    if (!filtered.length) return null;
    filtered.sort(function (first, second) { return first.score - second.score; });
    var chosen = filtered[0];
    return {
      type: "polyline",
      style: style,
      interval: interval,
      points: chosen.points,
      startDir: chosen.startDir,
      endDir: chosen.endDir
    };
  }

  function applyThroughLineSmoothing(line, geoms) {
    if (!line || line.loop || !Array.isArray(geoms)) return;
    var configs = lineThroughConfigs(line);
    if (!configs.length) return;
    var intervals = lineNodeIntervals(line);
    configs.forEach(function (config) {
      var station = lineEndpointStation(line, config.endpoint);
      if (!station) return;
      var ownerIndex = config.endpoint === "start" ? 0 : intervals.length - 1;
      var ownerInterval = intervals[ownerIndex];
      var ownerGeom = geoms[ownerIndex];
      if (!ownerInterval || !ownerGeom) return;
      var targetIndex = lineIntervalIndexAdjacentToStation(config.target, station.id, config.direction);
      if (targetIndex < 0) return;
      var targetIntervals = lineNodeIntervals(config.target);
      var targetInterval = targetIntervals[targetIndex];
      if (!targetInterval) return;
      var ownerStyle = lineIntervalStyle(line, ownerInterval);
      var targetStyle = lineIntervalStyle(config.target, targetInterval);
      if (!intervalStylesSmooth(ownerStyle, targetStyle)) return;
      var targetGeoms = buildLineIntervalGeometriesRaw(config.target);
      var targetGeom = targetGeoms[targetIndex];
      if (!targetGeom) return;
      var targetOutward = throughOutwardTangent(targetGeom, targetInterval, station.id);
      if (!targetOutward) return;
      var routed = rerouteThroughInterval(ownerGeom, ownerInterval, station, { x: -targetOutward.x, y: -targetOutward.y }, config.endpoint === "start", ownerStyle);
      if (routed) geoms[ownerIndex] = routed;
    });
  }

  function buildLineIntervalGeometries(line) {
    var geoms = buildLineIntervalGeometriesRaw(line);
    applyThroughLineSmoothing(line, geoms);
    return geoms;
  }

  function pathDataForLine(line) {
    return pathDataForGeometryList(buildLineIntervalGeometries(line), line.loop === true);
  }

  function lineClosingSegmentPath(line, from, to) {
    var points = [{ x: from.x, y: from.y, station: true }];
    var mids = routeMidsForStyle(line.pathStyle, from, to);
    mids.forEach(function (mid) {
      if (samePoint(mid, from) || samePoint(mid, to)) return;
      points.push({ x: mid.x, y: mid.y, station: false, elbow: true });
    });
    points.push({ x: to.x, y: to.y, station: true });
    return roundedPolylinePath(points);
  }

  function linePairForAdjacentPathIndex(line, pathIndex, stationIndices) {
    var pairs = lineIntervalPairs(line);
    if (!pairs.length) return null;
    if (!stationIndices.length) return null;
    if (pathIndex < stationIndices[0]) return pairs[0];
    for (var i = 0; i < stationIndices.length - 1; i += 1) {
      if (pathIndex >= stationIndices[i] && pathIndex < stationIndices[i + 1]) return pairs[i] || null;
    }
    if (line.loop) return pairs[pairs.length - 1];
    return pairs[pairs.length - 1];
  }

  function buildLineSegmentPathsWithVirtuals(line) {
    var points = pathPointsForLine(line);
    if (points.length < 2) return [];
    var stationIndices = [];
    points.forEach(function (point, index) {
      if (point.station && point.id) stationIndices.push(index);
    });
    if (!stationIndices.length) return [];
    var result = [];

    if (line.pathStyle === "straight" || line.pathStyle === "curved") {
      var intervalCount = line.loop ? points.length : points.length - 1;
      for (var i = 0; i < intervalCount; i += 1) {
        var pair = linePairForAdjacentPathIndex(line, i, stationIndices);
        if (!pair) continue;
        var d;
        if (line.pathStyle === "curved") {
          d = catmullRomIntervalPath(points, i, line.loop);
        } else {
          var nextPoint = points[(i + 1) % points.length];
          d = "M " + formatNumber(points[i].x) + " " + formatNumber(points[i].y) +
            " L " + formatNumber(nextPoint.x) + " " + formatNumber(nextPoint.y);
        }
        if (!d) continue;
        var status = segmentStatusFor(line, pair.from.id, pair.to.id);
        result.push({
          d: d,
          from: pair.from,
          to: pair.to,
          elevated: status.elevated,
          unopened: status.unopened
        });
      }
      return result;
    }

    var pairs = lineIntervalPairs(line);
    var closed = line.loop && routePointsClosed(points);
    pairs.forEach(function (pair, pairIndex) {
      var startIndex = -1;
      var endIndex = -1;
      points.forEach(function (point, pointIndex) {
        if (!point.station || !point.id) return;
        if (startIndex < 0 && point.id === pair.from.id) startIndex = pointIndex;
      });
      if (startIndex < 0) return;
      points.forEach(function (point, pointIndex) {
        if (pointIndex <= startIndex || !point.station || !point.id) return;
        if (endIndex < 0 && point.id === pair.to.id) endIndex = pointIndex;
      });
      var d = "";
      if (line.loop && pairIndex === pairs.length - 1 && !closed) {
        d = lineClosingSegmentPath(line, pair.from, pair.to);
      } else if (startIndex >= 0 && endIndex > startIndex) {
        d = roundedPolylinePath(points.slice(startIndex, endIndex + 1));
      }
      if (!d) return;
      var status = segmentStatusFor(line, pair.from.id, pair.to.id);
      result.push({
        d: d,
        from: pair.from,
        to: pair.to,
        elevated: status.elevated,
        unopened: status.unopened
      });
    });
    return result;
  }

  function buildLineSegmentPaths(line) {
    var geoms = buildLineIntervalGeometries(line);
    var nodes = lineAllPoints(line);
    var result = [];
    lineIntervalPairs(line).forEach(function (pair) {
      var d = lineSegmentPathData(line, geoms, nodes, pair.from, pair.to);
      if (!d) return;
      var status = segmentStatusFor(line, pair.from.id, pair.to.id);
      result.push({
        d: d,
        from: pair.from,
        to: pair.to,
        elevated: status.elevated,
        unopened: status.unopened
      });
    });
    return result;
  }

  /* ---------- Label placement ---------- */

  function autoLabelDirection(station) {
    var refs = linesForStation(station.id);
    var horizontal = 0;
    var vertical = 0;
    var diagonal = 0;
    refs.forEach(function (line) {
      var index = line.stations.indexOf(station.id);
      var neighbours = [];
      if (index > 0) neighbours.push(getStation(line.stations[index - 1]));
      if (index >= 0 && index < line.stations.length - 1) neighbours.push(getStation(line.stations[index + 1]));
      neighbours.forEach(function (neighbour) {
        if (!neighbour) return;
        var dx = Math.abs(neighbour.x - station.x);
        var dy = Math.abs(neighbour.y - station.y);
        if (dx > dy * 1.3) horizontal += 1;
        else if (dy > dx * 1.3) vertical += 1;
        else diagonal += 1;
      });
    });
    if (horizontal && vertical) return "ne";
    if (horizontal) return "n";
    if (vertical) return "e";
    if (diagonal) return "se";
    return "e";
  }

  function stationMarkerRadius(station, service) {
    service = service || stationService(station, linesForStation(station.id));
    var radius = service.transferLineCount > 1 ? (station.plainTransfer ? 7.4 : 10.7) : 6.85;
    return radius * (service.tramOnly ? TRAM_STATION_MARKER_SCALE : 1);
  }

  function stationLabelRadius(station, service) {
    return stationMarkerRadius(station, service) + 1;
  }

  function stationLabelMetrics(station, service) {
    service = service || stationService(station, linesForStation(station.id));
    var tramOnly = service.tramOnly;
    var cnSize = tramOnly ? TRAM_STATION_LABEL_SIZE : STATION_LABEL_SIZE;
    var sizeScale = cnSize / STATION_LABEL_SIZE;
    var cn = String(station.name || "").trim();
    var en = project.bilingual && !tramOnly ? String(station.en || "").trim() : "";
    var hasSecondary = en.length > 0;
    var cnWidth = estimateTextWidth(cn, cnSize);
    var enWidth = hasSecondary ? estimateTextWidth(en, STATION_EN_SIZE) * 1.07 : 0;
    var textWidth = Math.max(cnWidth, enWidth);
    var top = -14.8 * sizeScale;
    var bottom = hasSecondary ? 11.6 : 3 * sizeScale;
    return {
      cn: cn,
      cnSize: cnSize,
      cnWidth: cnWidth,
      passingAttached: station.passing === true && !station.passingOffset,
      en: en,
      hasSecondary: hasSecondary,
      textWidth: textWidth,
      width: textWidth + 3.2,
      top: top,
      bottom: bottom,
      height: bottom - top
    };
  }

  function stationLabelTextAnchor(station, placement) {
    var align = station && station.labelAlign ? station.labelAlign : "auto";
    if (align === "left") return "start";
    if (align === "center") return "middle";
    if (align === "right") return "end";
    return placement && placement.anchor ? placement.anchor : "middle";
  }

  function stationLabelAnchorOffset(station, metrics) {
    var anchor = stationLabelTextAnchor(station, { anchor: "middle" });
    if (anchor === "start") return metrics.textWidth / 2;
    if (anchor === "end") return -metrics.textWidth / 2;
    return 0;
  }

  function fixedLabelPlacement(station, direction, markerRadius, metrics) {
    var up = direction.indexOf("n") !== -1;
    var down = direction.indexOf("s") !== -1;
    var side = direction.indexOf("w") !== -1 ? -1 : direction.indexOf("e") !== -1 ? 1 : 0;
    var gap = markerRadius + 2;
    var x = side * (up || down ? gap * 0.78 : gap);
    var y = up ? -gap - metrics.bottom : down ? gap - metrics.top : -(metrics.top + metrics.bottom) / 2;
    if (side && (up || down)) y += (up ? 1 : -1) * gap * 0.4;
    return { x: x, y: y, anchor: side < 0 ? "end" : side > 0 ? "start" : "middle",
      cnY: 0, enY: STATION_EN_BASELINE };
  }

  function clampFreeLabelOffsets(station, metrics, dx, dy) {
    var half = metrics.width / 2;
    var minX = WORLD_MIN + 8 + half - station.x;
    var maxX = WORLD_MAX - 8 - half - station.x;
    var minY = WORLD_MIN + 8 - metrics.top - station.y;
    var maxY = WORLD_MAX - 8 - metrics.bottom - station.y;
    if (minX > maxX) minX = maxX = (minX + maxX) / 2;
    if (minY > maxY) minY = maxY = (minY + maxY) / 2;
    return {
      x: clamp(dx, minX, maxX),
      y: clamp(dy, minY, maxY)
    };
  }

  function freeLabelPlacement(station, metrics) {
    var offsets = clampFreeLabelOffsets(station, metrics, Number(station.labelDx) || 0, Number(station.labelDy) || 0);
    return { x: offsets.x, y: offsets.y, anchor: "middle", cnY: 0, enY: STATION_EN_BASELINE };
  }

  function labelDataCenter(placement, metrics, anchor) {
    var textAnchor = anchor || placement.anchor;
    var centerX = placement.x;
    if (textAnchor === "start") centerX += metrics.textWidth / 2;
    else if (textAnchor === "end") centerX -= metrics.textWidth / 2;
    return { x: centerX, y: placement.y + placement.cnY };
  }

  function labelBoundsFor(station, placement, metrics) {
    var anchor = stationLabelTextAnchor(station, placement);
    var center = labelDataCenter(placement, metrics, anchor);
    var half = metrics.width / 2;
    var worldCenterX = station.x + center.x;
    var baseline = station.y + center.y;
    var right = worldCenterX + half;
    if (metrics.passingAttached) {
      right = Math.max(right, station.x + placement.x + attachedPassingLabelX(metrics, anchor) + STATION_PASSING_LABEL_WIDTH + 4);
    }
    return {
      left: worldCenterX - half,
      right: right,
      top: baseline + metrics.top,
      bottom: baseline + metrics.bottom
    };
  }

  function attachedPassingLabelX(metrics, anchor) {
    if (anchor === "end") return STATION_PASSING_LABEL_GAP;
    return STATION_PASSING_LABEL_GAP + (anchor === "middle" ? metrics.cnWidth / 2 : metrics.cnWidth);
  }

  function clampPassingLabelOffset(station, offset) {
    var x = clamp(station.x + offset.x, WORLD_MIN + 8, WORLD_MAX - 8 - STATION_PASSING_LABEL_WIDTH);
    var y = clamp(station.y + offset.y, WORLD_MIN + 8 + STATION_PASSING_LABEL_SIZE, WORLD_MAX - 11);
    return { x: x - station.x, y: y - station.y };
  }

  function labelBoxesOverlap(a, b, padding) {
    var pad = Number(padding) || 0;
    return a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
  }

  function labelOverlapArea(a, b) {
    var width = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
    var height = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    return width * height;
  }

  function pointInBox(x, y, box) {
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  }

  function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
    function cross(px, py, qx, qy, rx, ry) {
      return (qx - px) * (ry - py) - (qy - py) * (rx - px);
    }
    var d1 = cross(ax, ay, bx, by, cx, cy);
    var d2 = cross(ax, ay, bx, by, dx, dy);
    var d3 = cross(cx, cy, dx, dy, ax, ay);
    var d4 = cross(cx, cy, dx, dy, bx, by);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  }

  function segmentIntersectsBox(x1, y1, x2, y2, box) {
    if (pointInBox(x1, y1, box) || pointInBox(x2, y2, box)) return true;
    return segmentsIntersect(x1, y1, x2, y2, box.left, box.top, box.right, box.top) ||
      segmentsIntersect(x1, y1, x2, y2, box.right, box.top, box.right, box.bottom) ||
      segmentsIntersect(x1, y1, x2, y2, box.right, box.bottom, box.left, box.bottom) ||
      segmentsIntersect(x1, y1, x2, y2, box.left, box.bottom, box.left, box.top);
  }

  // A code has the same proportions on the track and in the legend.
  function routePlateWidth(code, height) {
    return Math.max(height, estimateTextWidth(code, height * .76) + height * .28);
  }

  function lineTagMetrics(line) {
    var code = String(line.code || "").trim();
    if (!code) return null;
    // Only the on-map tags distinguish trams by size. The key uses a common row height.
    var height = 17 * (line.type === "tram" ? TRAM_TAG_SCALE : 1);
    return { code: code, width: routePlateWidth(code, height), height: height };
  }

  function lineTagAnchors(line, count) {
    var stations = linePathPoints(line);
    var totalCount = clamp(Math.round(Number(count) || 0), 0, MAX_LINE_TAGS);
    if (!stations.length || totalCount <= 0) return [];
    var points = stations.map(function (station) {
      return { x: station.x, y: station.y, station: station };
    });
    var isClosed = line.loop === true && points.length > 2;
    if (isClosed) {
      points.push({ x: points[0].x, y: points[0].y, station: points[0].station });
    }
    var anchors = [];
    if (points.length === 1 || isClosed && points.length === 2) {
      for (var singleIndex = 0; singleIndex < totalCount; singleIndex += 1) {
        anchors.push({
          index: singleIndex,
          point: { x: points[0].x, y: points[0].y },
          station: points[0].station,
          direction: { x: -1, y: 0 },
          markerRadius: stationMarkerRadius(points[0].station),
          fraction: totalCount === 1 ? 0.5 : singleIndex / totalCount
        });
      }
      return anchors;
    }
    var lengths = [];
    var totalLength = 0;
    for (var i = 1; i < points.length; i += 1) {
      var segmentLength = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
      lengths.push(segmentLength);
      totalLength += segmentLength;
    }
    if (!(totalLength > 0)) {
      for (var zeroIndex = 0; zeroIndex < totalCount; zeroIndex += 1) {
        anchors.push({
          index: zeroIndex,
          point: { x: points[0].x, y: points[0].y },
          station: points[0].station,
          direction: { x: -1, y: 0 },
          markerRadius: stationMarkerRadius(points[0].station),
          fraction: totalCount === 1 ? 0.5 : zeroIndex / totalCount
        });
      }
      return anchors;
    }
    var fractions = [];
    if (totalCount === 1) {
      fractions.push(0.5);
    } else {
      for (var fractionIndex = 0; fractionIndex < totalCount; fractionIndex += 1) {
        fractions.push(isClosed ? fractionIndex / totalCount : fractionIndex / (totalCount - 1));
      }
    }
    fractions.forEach(function (fraction, index) {
      var target = fraction * totalLength;
      var walked = 0;
      var segmentIndex = 0;
      for (; segmentIndex < lengths.length - 1; segmentIndex += 1) {
        if (target <= walked + lengths[segmentIndex]) break;
        walked += lengths[segmentIndex];
      }
      var segmentLength = lengths[segmentIndex] || 1;
      var local = clamp((target - walked) / segmentLength, 0, 1);
      var from = points[segmentIndex];
      var to = points[segmentIndex + 1];
      var point = {
        x: from.x + (to.x - from.x) * local,
        y: from.y + (to.y - from.y) * local
      };
      var direction;
      if (!isClosed && fraction <= 0) {
        direction = unitVector(points[1], points[0]);
      } else if (!isClosed && fraction >= 1) {
        direction = unitVector(points[points.length - 2], points[points.length - 1]);
      } else {
        direction = unitVector(from, to);
      }
      var atEndpoint = !isClosed && (fraction <= 0 || fraction >= 1);
      var endpointStation = atEndpoint ? (fraction <= 0 ? points[0].station : points[points.length - 1].station) : null;
      anchors.push({
        index: index,
        point: point,
        station: endpointStation || { x: point.x, y: point.y },
        direction: direction,
        markerRadius: endpointStation ? stationMarkerRadius(endpointStation) : 6.8,
        fraction: fraction
      });
    });
    return anchors;
  }

  function lineTagBounds(centerX, centerY, width, height) {
    return {
      left: centerX - width / 2,
      right: centerX + width / 2,
      top: centerY - height / 2,
      bottom: centerY + height / 2
    };
  }

  function clampLineTagCenter(centerX, centerY, width, height) {
    var halfWidth = width / 2;
    var halfHeight = height / 2;
    var minX = WORLD_MIN + 8 + halfWidth;
    var maxX = WORLD_MAX - 8 - halfWidth;
    var minY = WORLD_MIN + 8 + halfHeight;
    var maxY = WORLD_MAX - 8 - halfHeight;
    if (minX > maxX) minX = maxX = (minX + maxX) / 2;
    if (minY > maxY) minY = maxY = (minY + maxY) / 2;
    return {
      x: clamp(centerX, minX, maxX),
      y: clamp(centerY, minY, maxY)
    };
  }

  function manualLineTagCenter(line, anchor, width, height) {
    var offsets = line && Array.isArray(line.tagOffsets) ? line.tagOffsets : [];
    var offset = offsets[anchor.index];
    if (!offset || !Number.isFinite(offset.x) || !Number.isFinite(offset.y)) return null;
    return clampLineTagCenter(anchor.point.x + offset.x, anchor.point.y + offset.y, width, height);
  }

  function chooseLineTagCenter(line, terminal, width, height, layout) {
    var naturalAngle = Math.atan2(terminal.direction.y, terminal.direction.x);
    var markerRadius = Number.isFinite(terminal.markerRadius) ? terminal.markerRadius : stationMarkerRadius(terminal.station);
    var baseDistance = Math.max(42, markerRadius + Math.hypot(width, height) / 2 + 18);
    var distances = [baseDistance, baseDistance + 18, baseDistance + 40, baseDistance + 68, baseDistance + 100];
    var offsets = [0, 15, -15, 30, -30, 45, -45, 60, -60, 75, -75, 90, -90, 105, -105, 120, -120, 135, -135, 150, -150, 165, -165, 180];
    var best = null;

    offsets.forEach(function (offset) {
      var rad = naturalAngle + (offset * Math.PI) / 180;
      distances.forEach(function (distance) {
        var center = {
          x: terminal.station.x + Math.cos(rad) * distance,
          y: terminal.station.y + Math.sin(rad) * distance
        };
        var bounds = lineTagBounds(center.x, center.y, width, height);
        if (bounds.left < WORLD_MIN + 8 || bounds.right > WORLD_MAX - 8 || bounds.top < WORLD_MIN + 8 || bounds.bottom > WORLD_MAX - 8) return;
        var penalty = distance * 0.18 + Math.abs(offset) * 0.12;
        layout.labels.forEach(function (other) {
          if (labelBoxesOverlap(bounds, other, 8)) {
            penalty += 1000000000 + labelOverlapArea(bounds, other) * 100;
          }
        });
        layout.markers.forEach(function (marker) {
          if (labelBoxesOverlap(bounds, marker, 4)) penalty += 500000000;
        });
        layout.blocks.forEach(function (block) {
          if (labelBoxesOverlap(bounds, block, 0)) penalty += 2000000000;
        });
        layout.tracks.forEach(function (track) {
          var expanded = {
            left: bounds.left - track.pad,
            right: bounds.right + track.pad,
            top: bounds.top - track.pad,
            bottom: bounds.bottom + track.pad
          };
          if (segmentIntersectsBox(track.x1, track.y1, track.x2, track.y2, expanded)) {
            penalty += 5000000;
          }
        });
        if (!best || penalty < best.penalty) {
          best = { center: center, bounds: bounds, penalty: penalty, distance: distance };
        }
      });
    });

    if (best) return best;
    var fallbackCenter = clampLineTagCenter(
      terminal.station.x + terminal.direction.x * 38,
      terminal.station.y + terminal.direction.y * 38,
      width,
      height
    );
    return {
      center: fallbackCenter,
      bounds: lineTagBounds(fallbackCenter.x, fallbackCenter.y, width, height),
      penalty: Infinity,
      distance: 38
    };
  }

  function placeLineTags(layout) {
    layout.lineTags = [];
    project.lines.forEach(function (line) {
      if (line.visible === false) return;
      var code = String(line.code || "").trim();
      if (!code) return;
      var count = lineTagCount(line);
      if (!count) return;
      var metrics = lineTagMetrics(line);
      if (!metrics) return;
      var anchors = lineTagAnchors(line, count);
      anchors.forEach(function (anchor) {
        var mode = "auto";
        var center = manualLineTagCenter(line, anchor, metrics.width, metrics.height);
        if (center) {
          mode = "free";
        } else {
          var placed = chooseLineTagCenter(line, anchor, metrics.width, metrics.height, layout);
          center = placed.center;
        }
        var bounds = lineTagBounds(center.x, center.y, metrics.width, metrics.height);
        var entry = Object.assign({}, metrics, {
          line: line,
          lineId: line.id,
          tagIndex: anchor.index,
          center: center,
          bounds: bounds,
          mode: mode,
          fill: line.color
        });
        layout.lineTags.push(entry);
        layout.labels.push(bounds);
      });
    });
    return layout.lineTags;
  }

  function stationIsDisplayed(station) {
    if (station.visible === false) return false;
    var refs = linesForStation(station.id);
    if (!refs.length) return true;
    return refs.some(function (line) { return line.visible !== false; });
  }

  function iconBadgeBounds(centerX, centerY) {
    var radius = STATION_ICON_BADGE_RADIUS + 2;
    return {
      left: centerX - radius,
      right: centerX + radius,
      top: centerY - radius,
      bottom: centerY + radius
    };
  }

  function clampIconBadgeCenter(centerX, centerY) {
    var radius = STATION_ICON_BADGE_RADIUS + 4;
    return {
      x: clamp(centerX, WORLD_MIN + 8 + radius, WORLD_MAX - 8 - radius),
      y: clamp(centerY, WORLD_MIN + 8 + radius, WORLD_MAX - 8 - radius)
    };
  }

  function manualIconBadgeCenter(station, iconKey) {
    var offsets = station.iconOffsets;
    if (!offsets || typeof offsets !== "object") return null;
    var offset = offsets[iconKey];
    if (!offset || !Number.isFinite(offset.x) || !Number.isFinite(offset.y)) return null;
    return clampIconBadgeCenter(station.x + offset.x, station.y + offset.y);
  }

  function manualIconBoxes(displayStations) {
    var boxes = [];
    displayStations.forEach(function (station) {
      if (stationHasMergedIcons(station)) return;
      stationIcons(station).forEach(function (iconKey) {
        if (iconKey === "rail") return;
        var center = manualIconBadgeCenter(station, iconKey);
        if (center) boxes.push(iconBadgeBounds(center.x, center.y));
      });
    });
    return boxes;
  }

  function chooseIconBadgeCenter(station, iconKey, layout) {
    var markerRadius = stationMarkerRadius(station);
    var baseDistance = markerRadius + STATION_ICON_BADGE_RADIUS + 14;
    var distances = [baseDistance, baseDistance + 18, baseDistance + 42, baseDistance + 76, baseDistance + 118, baseDistance + 168];
    var angles = [];
    for (var angleIndex = 0; angleIndex < 360; angleIndex += 10) angles.push(angleIndex);
    var best = null;
    angles.forEach(function (angle) {
      var rad = (angle * Math.PI) / 180;
      distances.forEach(function (distance) {
        var center = {
          x: station.x + Math.cos(rad) * distance,
          y: station.y + Math.sin(rad) * distance
        };
        var bounds = iconBadgeBounds(center.x, center.y);
        if (bounds.left < WORLD_MIN + 8 || bounds.right > WORLD_MAX - 8 || bounds.top < WORLD_MIN + 8 || bounds.bottom > WORLD_MAX - 8) return;
        var penalty = distance * 0.16;
        layout.labels.forEach(function (other) {
          if (labelBoxesOverlap(bounds, other, 3)) {
            penalty += 1000000000 + labelOverlapArea(bounds, other) * 100;
          }
        });
        layout.markers.forEach(function (marker) {
          if (labelBoxesOverlap(bounds, marker, 2)) penalty += 500000000;
        });
        layout.blocks.forEach(function (block) {
          if (labelBoxesOverlap(bounds, block, 0)) penalty += 2000000000;
        });
        layout.tracks.forEach(function (track) {
          var expanded = {
            left: bounds.left - track.pad,
            right: bounds.right + track.pad,
            top: bounds.top - track.pad,
            bottom: bounds.bottom + track.pad
          };
          if (segmentIntersectsBox(track.x1, track.y1, track.x2, track.y2, expanded)) {
            penalty += 20000000;
          }
        });
        if (!best || penalty < best.penalty) {
          best = { center: center, bounds: bounds, penalty: penalty, distance: distance };
        }
      });
    });
    if (best) return best;
    var fallbackCenter = clampIconBadgeCenter(station.x + baseDistance, station.y);
    return {
      center: fallbackCenter,
      bounds: iconBadgeBounds(fallbackCenter.x, fallbackCenter.y),
      penalty: Infinity,
      distance: baseDistance
    };
  }

  function placeStationIcons(layout, displayStations) {
    layout.icons = [];
    if (!displayStations.length) return layout.icons;

    // Reserve every manually positioned icon first so automatic icons can avoid them.
    displayStations.forEach(function (station) {
      if (stationHasMergedIcons(station)) return;
      stationIcons(station).forEach(function (iconKey) {
        if (iconKey === "rail") return;
        var center = manualIconBadgeCenter(station, iconKey);
        if (!center) return;
        var bounds = iconBadgeBounds(center.x, center.y);
        var typeInfo = STATION_ICON_TYPES[iconKey];
        layout.icons.push({
          station: station,
          stationId: station.id,
          iconKey: iconKey,
          typeName: typeInfo ? typeInfo.name : iconKey,
          center: center,
          bounds: bounds,
          mode: "free"
        });
        layout.labels.push(bounds);
      });
    });

    // Place automatic icons around their stations, avoiding the layout so far.
    displayStations.forEach(function (station) {
      if (stationHasMergedIcons(station)) return;
      stationIcons(station).forEach(function (iconKey) {
        if (iconKey === "rail") return;
        if (manualIconBadgeCenter(station, iconKey)) return;
        var placed = chooseIconBadgeCenter(station, iconKey, layout);
        var typeInfo = STATION_ICON_TYPES[iconKey];
        layout.icons.push({
          station: station,
          stationId: station.id,
          iconKey: iconKey,
          typeName: typeInfo ? typeInfo.name : iconKey,
          center: placed.center,
          bounds: placed.bounds,
          mode: "auto"
        });
        layout.labels.push(placed.bounds);
      });
    });
    return layout.icons;
  }

  function stationDistrictMetrics(station) {
    var text = String(station && station.district != null ? station.district : "").trim();
    if (!text) return null;
    var fontSize = 10.6;
    var height = 14.7;
    var width = Math.ceil(estimateTextWidth(text, fontSize) + 6);
    return {
      text: text,
      fontSize: fontSize,
      lineHeight: height,
      width: width,
      height: height,
      radius: 2.7,
      textY: 3.8
    };
  }

  function districtBadgeBounds(center, metrics) {
    return {
      left: center.x - metrics.width / 2,
      right: center.x + metrics.width / 2,
      top: center.y - metrics.height / 2,
      bottom: center.y + metrics.height / 2
    };
  }

  function clampDistrictBadgeCenter(centerX, centerY, metrics) {
    var halfWidth = metrics.width / 2;
    var halfHeight = metrics.height / 2;
    return {
      x: clamp(centerX, WORLD_MIN + 8 + halfWidth, WORLD_MAX - 8 - halfWidth),
      y: clamp(centerY, WORLD_MIN + 8 + halfHeight, WORLD_MAX - 8 - halfHeight)
    };
  }

  function manualDistrictBadgeCenter(station, metrics) {
    var offset = station && station.districtOffset;
    if (!offset || !Number.isFinite(offset.x) || !Number.isFinite(offset.y)) return null;
    return clampDistrictBadgeCenter(station.x + offset.x, station.y + offset.y, metrics);
  }

  function chooseDistrictBadgeCenter(station, metrics, layout) {
    var markerRadius = stationMarkerRadius(station);
    var baseDistance = markerRadius + 12 + metrics.height / 2;
    var distances = [baseDistance, baseDistance + 18, baseDistance + 38, baseDistance + 64, baseDistance + 102];
    var angles = [];
    for (var angle = -90; angle < 270; angle += 15) angles.push(angle);
    var best = null;
    angles.forEach(function (angle) {
      var rad = angle * Math.PI / 180;
      distances.forEach(function (distance) {
        var center = {
          x: station.x + Math.cos(rad) * distance,
          y: station.y + Math.sin(rad) * distance
        };
        var bounds = districtBadgeBounds(center, metrics);
        if (bounds.left < WORLD_MIN + 8 || bounds.right > WORLD_MAX - 8 || bounds.top < WORLD_MIN + 8 || bounds.bottom > WORLD_MAX - 8) return;
        var penalty = distance * 0.18;
        layout.labels.forEach(function (other) {
          if (labelBoxesOverlap(bounds, other, 3)) penalty += 1000000000 + labelOverlapArea(bounds, other) * 100;
        });
        layout.markers.forEach(function (marker) {
          if (labelBoxesOverlap(bounds, marker, 2)) penalty += 500000000;
        });
        layout.blocks.forEach(function (block) {
          if (labelBoxesOverlap(bounds, block, 0)) penalty += 2000000000;
        });
        layout.tracks.forEach(function (track) {
          var expanded = {
            left: bounds.left - track.pad,
            right: bounds.right + track.pad,
            top: bounds.top - track.pad,
            bottom: bounds.bottom + track.pad
          };
          if (segmentIntersectsBox(track.x1, track.y1, track.x2, track.y2, expanded)) penalty += 20000000;
        });
        if (!best || penalty < best.penalty) best = { center: center, bounds: bounds, penalty: penalty, distance: distance };
      });
    });
    if (best) return best;
    var fallback = clampDistrictBadgeCenter(station.x, station.y - baseDistance, metrics);
    return { center: fallback, bounds: districtBadgeBounds(fallback, metrics), penalty: Infinity, distance: baseDistance };
  }

  function placeStationDistricts(layout, displayStations) {
    layout.districtBadges = [];
    var entries = [];
    displayStations.forEach(function (station) {
      var metrics = stationDistrictMetrics(station);
      if (!metrics) return;
      var manual = manualDistrictBadgeCenter(station, metrics);
      if (manual) entries.push({ station: station, metrics: metrics, center: manual, mode: "free" });
    });
    entries.forEach(function (entry) {
      entry.bounds = districtBadgeBounds(entry.center, entry.metrics);
      layout.districtBadges.push(entry);
      layout.labels.push(entry.bounds);
    });
    displayStations.forEach(function (station) {
      var metrics = stationDistrictMetrics(station);
      if (!metrics) return;
      if (manualDistrictBadgeCenter(station, metrics)) return;
      var placed = chooseDistrictBadgeCenter(station, metrics, layout);
      var entry = { station: station, metrics: metrics, center: placed.center, bounds: placed.bounds, mode: "auto" };
      layout.districtBadges.push(entry);
      layout.labels.push(placed.bounds);
    });
    return layout.districtBadges;
  }

  function externalRailMetrics(station) {
    var railways = activeExternalRailways(station);
    var fontSize = 9.5;
    var height = 16;
    var padding = 0;
    var iconSize = 16;
    var gap = 1.5;
    var codeGap = 1.9;
    var entries = [];
    var cursor = 0;
    railways.forEach(function (rail, index) {
      var text = String(rail.code || "").trim();
      if (!text) return;
      var textWidth = Math.max(16, estimateTextWidth(text, fontSize) + 4);
      if (index > 0) cursor += codeGap;
      entries.push({
        text: text,
        color: String(rail.color).toUpperCase(),
        x: cursor,
        width: textWidth
      });
      cursor += textWidth;
    });
    var textWidth = entries.length ? cursor : 0;
    var width = entries.length ? Math.ceil((padding * 2 + iconSize + gap + textWidth) * 10) / 10 : height;
    return {
      entries: entries,
      fullCodes: entries.map(function (entry) { return entry.text; }).join(" "),
      count: entries.length,
      fontSize: fontSize,
      width: width,
      height: height,
      radius: 1.8,
      padding: padding,
      iconSize: iconSize,
      gap: gap,
      textY: 3.1
    };
  }

  function externalRailBadgeBounds(center, metrics) {
    return {
      left: center.x - metrics.width / 2,
      right: center.x + metrics.width / 2,
      top: center.y - metrics.height / 2,
      bottom: center.y + metrics.height / 2
    };
  }

  function manualRailBadgeCenter(station, metrics) {
    var offset = station && station.iconOffsets ? station.iconOffsets.rail : null;
    if (!offset || !Number.isFinite(offset.x) || !Number.isFinite(offset.y)) return null;
    return clampExternalRailCenter(station.x + offset.x, station.y + offset.y, metrics);
  }

  function clampExternalRailCenter(centerX, centerY, metrics) {
    var halfWidth = metrics.width / 2;
    var halfHeight = metrics.height / 2;
    return {
      x: clamp(centerX, WORLD_MIN + 8 + halfWidth, WORLD_MAX - 8 - halfWidth),
      y: clamp(centerY, WORLD_MIN + 8 + halfHeight, WORLD_MAX - 8 - halfHeight)
    };
  }

  function chooseExternalRailBadgeCenter(station, metrics, layout) {
    var markerRadius = stationMarkerRadius(station);
    var baseDistance = markerRadius + 11 + metrics.height / 2;
    var distances = [baseDistance, baseDistance + 15, baseDistance + 32, baseDistance + 54, baseDistance + 82];
    var angles = [];
    for (var angle = -90; angle < 270; angle += 15) angles.push(angle);
    var best = null;
    angles.forEach(function (angle) {
      var rad = angle * Math.PI / 180;
      distances.forEach(function (distance) {
        var center = {
          x: station.x + Math.cos(rad) * distance,
          y: station.y + Math.sin(rad) * distance
        };
        var bounds = externalRailBadgeBounds(center, metrics);
        if (bounds.left < WORLD_MIN + 8 || bounds.right > WORLD_MAX - 8 || bounds.top < WORLD_MIN + 8 || bounds.bottom > WORLD_MAX - 8) return;
        var penalty = distance * 0.2;
        layout.labels.forEach(function (other) {
          if (labelBoxesOverlap(bounds, other, 3)) penalty += 1000000000 + labelOverlapArea(bounds, other) * 100;
        });
        layout.markers.forEach(function (marker) {
          if (labelBoxesOverlap(bounds, marker, 2)) penalty += 500000000;
        });
        layout.blocks.forEach(function (block) {
          if (labelBoxesOverlap(bounds, block, 0)) penalty += 2000000000;
        });
        layout.tracks.forEach(function (track) {
          var expanded = {
            left: bounds.left - track.pad,
            right: bounds.right + track.pad,
            top: bounds.top - track.pad,
            bottom: bounds.bottom + track.pad
          };
          if (segmentIntersectsBox(track.x1, track.y1, track.x2, track.y2, expanded)) penalty += 20000000;
        });
        if (!best || penalty < best.penalty) best = { center: center, bounds: bounds, penalty: penalty, distance: distance };
      });
    });
    if (best) return best;
    var fallback = clampExternalRailCenter(station.x, station.y - baseDistance, metrics);
    return { center: fallback, bounds: externalRailBadgeBounds(fallback, metrics), penalty: Infinity, distance: baseDistance };
  }

  function placeExternalRailBadges(layout, displayStations) {
    layout.externalRailBadges = [];
    var autoStations = [];
    displayStations.forEach(function (station) {
      if (!stationHasRail(station) || stationHasMergedIcons(station)) return;
      var metrics = externalRailMetrics(station);
      if (!metrics) return;
      var manual = manualRailBadgeCenter(station, metrics);
      if (manual) {
        var manualBounds = externalRailBadgeBounds(manual, metrics);
        layout.externalRailBadges.push({
          station: station,
          metrics: metrics,
          center: manual,
          bounds: manualBounds,
          mode: "free"
        });
        layout.labels.push(manualBounds);
      } else {
        autoStations.push(station);
      }
    });
    autoStations.forEach(function (station) {
      var metrics = externalRailMetrics(station);
      var placed = chooseExternalRailBadgeCenter(station, metrics, layout);
      layout.externalRailBadges.push({
        station: station,
        metrics: metrics,
        center: placed.center,
        bounds: placed.bounds,
        mode: "auto"
      });
      layout.labels.push(placed.bounds);
    });
    return layout.externalRailBadges;
  }

  function mergedIconMetrics(station) {
    var icons = stationIcons(station);
    if (icons.length < 2) return null;
    var vertical = station.iconMerge === "vertical";
    var fontSize = 9.5;
    var iconSize = 16;
    var padding = 0.8;
    var gap = 1.5;
    var codeGap = 1.9;
    var rowHeight = 18;
    var items = [];
    icons.forEach(function (iconKey) {
      var item = {
        key: iconKey,
        typeName: STATION_ICON_TYPES[iconKey] ? STATION_ICON_TYPES[iconKey].name : iconKey,
        codes: []
      };
      if (iconKey === "rail") {
        var cursor = 0;
        activeExternalRailways(station).forEach(function (rail, index) {
          var code = String(rail.code || "").trim();
          if (!code) return;
          var textWidth = Math.max(16, estimateTextWidth(code, fontSize) + 4);
          if (index > 0) cursor += codeGap;
          item.codes.push({
            text: code,
            color: String(rail.color).toUpperCase(),
            x: cursor,
            width: textWidth
          });
          cursor += textWidth;
        });
        item.codeWidth = cursor;
        item.contentWidth = iconSize + (item.codes.length ? gap + item.codeWidth : 0);
      } else {
        item.contentWidth = iconSize;
      }
      item.cellWidth = Math.ceil((item.contentWidth + padding * 2) * 10) / 10;
      item.cellHeight = rowHeight;
      items.push(item);
    });
    var fullCodes = [];
    items.forEach(function (item) {
      item.codes.forEach(function (code) { fullCodes.push(code.text); });
    });
    if (vertical) {
      var maxWidth = Math.max.apply(null, items.map(function (item) { return item.cellWidth; }));
      return {
        vertical: true,
        items: items,
        width: Math.ceil(maxWidth * 10) / 10,
        height: rowHeight * items.length,
        radius: 1.8,
        padding: padding,
        iconSize: iconSize,
        gap: gap,
        fontSize: fontSize,
        rowHeight: rowHeight,
        fullCodes: fullCodes.join(" ")
      };
    }
    var totalWidth = items.reduce(function (sum, item) { return sum + item.cellWidth; }, 0);
    return {
      vertical: false,
      items: items,
      width: Math.ceil(totalWidth * 10) / 10,
      height: rowHeight,
      radius: 1.8,
      padding: padding,
      iconSize: iconSize,
      gap: gap,
      fontSize: fontSize,
      rowHeight: rowHeight,
      fullCodes: fullCodes.join(" ")
    };
  }

  function manualMergedBadgeCenter(station, metrics) {
    var offset = station && station.iconOffsets ? station.iconOffsets.merge : null;
    if (!offset || !Number.isFinite(offset.x) || !Number.isFinite(offset.y)) return null;
    return clampExternalRailCenter(station.x + offset.x, station.y + offset.y, metrics);
  }

  function placeMergedIconBadges(layout, displayStations) {
    layout.mergedIconBadges = [];
    var autoStations = [];
    displayStations.forEach(function (station) {
      if (!stationHasMergedIcons(station)) return;
      var metrics = mergedIconMetrics(station);
      if (!metrics) return;
      var manual = manualMergedBadgeCenter(station, metrics);
      if (manual) {
        var manualBounds = externalRailBadgeBounds(manual, metrics);
        layout.mergedIconBadges.push({
          station: station,
          metrics: metrics,
          center: manual,
          bounds: manualBounds,
          mode: "free"
        });
        layout.labels.push(manualBounds);
      } else {
        autoStations.push(station);
      }
    });
    autoStations.forEach(function (station) {
      var metrics = mergedIconMetrics(station);
      var placed = chooseExternalRailBadgeCenter(station, metrics, layout);
      layout.mergedIconBadges.push({
        station: station,
        metrics: metrics,
        center: placed.center,
        bounds: placed.bounds,
        mode: "auto"
      });
      layout.labels.push(placed.bounds);
    });
    return layout.mergedIconBadges;
  }

  function createLabelLayout(displayStations) {
    var layout = {
      labels: [],
      markers: [],
      tracks: [],
      blocks: [],
      fixed: {},
      hasAuto: false,
      lineTags: [],
      icons: [],
      districtBadges: [],
      externalRailBadges: [],
      mergedIconBadges: []
    };
    if (project.showTitle) layout.blocks.push(componentBlock(titleComponentModel()));
    if (project.showStats) layout.blocks.push(componentBlock(statsComponentModel()));
    if (project.showRouteLegend) layout.blocks.push(componentBlock(routeLegendComponentModel()));
    if (project.showNotesLegend) {
      var notesModelForLayout = notesLegendComponentModel();
      if (notesModelForLayout.items.length) layout.blocks.push(componentBlock(notesModelForLayout));
    }
    (project.textBoxes || []).forEach(function (box) {
      var boxBounds = textBoxBounds(box);
      layout.blocks.push({
        left: boxBounds.x - 6,
        right: boxBounds.x + boxBounds.width + 6,
        top: boxBounds.y - 6,
        bottom: boxBounds.y + boxBounds.height + 6,
        kind: "textbox"
      });
    });
    displayStations.forEach(function (station) {
      var service = stationService(station, linesForStation(station.id));
      var markerRadius = stationMarkerRadius(station, service);
      layout.markers.push({
        left: station.x - markerRadius - 5,
        right: station.x + markerRadius + 5,
        top: station.y - markerRadius - 5,
        bottom: station.y + markerRadius + 5
      });
      if (station.passing === true && station.passingOffset) {
        var offset = clampPassingLabelOffset(station, station.passingOffset);
        var x = station.x + offset.x;
        var y = station.y + offset.y;
        layout.labels.push({ left: x - 2, right: x + STATION_PASSING_LABEL_WIDTH + 2, top: y - STATION_PASSING_LABEL_SIZE - 2, bottom: y + 3 });
      }
      if (!String(station.name || "").trim()) return;
      if (station.label === "auto") {
        layout.hasAuto = true;
        return;
      }
      var metrics = stationLabelMetrics(station, service);
      var labelRadius = stationLabelRadius(station, service);
      var placement = station.label === "free"
        ? freeLabelPlacement(station, metrics)
        : fixedLabelPlacement(station, station.label || "e", labelRadius, metrics);
      var bounds = labelBoundsFor(station, placement, metrics);
      layout.labels.push(bounds);
      layout.fixed[station.id] = { placement: placement, bounds: bounds, metrics: metrics };
    });
    layout.labels = layout.labels.concat(manualIconBoxes(displayStations));

    var lineTagsVisible = project.lines.some(function (line) {
      return line.visible !== false && lineTagCount(line) > 0 && String(line.code || "").trim() && line.stations.length;
    });
    var hasIcons = displayStations.some(function (station) {
      return !stationHasMergedIcons(station) && stationIcons(station).some(function (iconKey) { return iconKey !== "rail"; });
    });
    var hasDistricts = displayStations.some(function (station) {
      return Boolean(stationDistrictMetrics(station));
    });
    var hasExternalRailways = displayStations.some(function (station) {
      return stationHasRail(station) && !stationHasMergedIcons(station);
    });
    var hasMergedIconBadges = displayStations.some(function (station) {
      return stationHasMergedIcons(station);
    });
    if (layout.hasAuto || lineTagsVisible || hasIcons || hasDistricts || hasExternalRailways || hasMergedIconBadges) {
      project.lines.forEach(function (line) {
        if (line.visible === false) return;
        var points = linePathPoints(line);
        for (var i = 1; i < points.length; i += 1) {
          layout.tracks.push({
            x1: points[i - 1].x,
            y1: points[i - 1].y,
            x2: points[i].x,
            y2: points[i].y,
            pad: Math.max(6, line.width / 2 + 5)
          });
        }
        if (line.loop && points.length > 2) {
          layout.tracks.push({
            x1: points[points.length - 1].x,
            y1: points[points.length - 1].y,
            x2: points[0].x,
            y2: points[0].y,
            pad: Math.max(6, line.width / 2 + 5)
          });
        }
      });
    }
    if (hasDistricts) placeStationDistricts(layout, displayStations);
    if (hasExternalRailways) placeExternalRailBadges(layout, displayStations);
    if (hasMergedIconBadges) placeMergedIconBadges(layout, displayStations);
    if (lineTagsVisible) {
      var baseLabels = layout.labels.slice();
      placeLineTags(layout);
      layout.labels = baseLabels.concat(layout.lineTags.map(function (entry) {
        return entry.bounds;
      }));
    }
    if (hasIcons) placeStationIcons(layout, displayStations);
    return layout;
  }

  function autoLabelPlacement(station, radius, metrics, layout) {
    var baseDistance = radius + 10 + Math.hypot(metrics.width, metrics.height) / 2;
    var distances = [baseDistance, baseDistance + 18, baseDistance + 38, baseDistance + 60];
    var best = null;
    for (var angle = 0; angle < 360; angle += 15) {
      var rad = (angle * Math.PI) / 180;
      for (var d = 0; d < distances.length; d += 1) {
        var distance = distances[d];
        var centerX = Math.cos(rad) * distance;
        var centerY = Math.sin(rad) * distance;
        var baseline = centerY - (metrics.top + metrics.bottom) / 2;
        var placement = { x: centerX, y: baseline, anchor: "middle", cnY: 0, enY: STATION_EN_BASELINE };
        var bounds = labelBoundsFor(station, placement, metrics);
        if (bounds.left < WORLD_MIN + 8 || bounds.right > WORLD_MAX - 8 || bounds.top < WORLD_MIN + 8 || bounds.bottom > WORLD_MAX - 8) continue;
        var penalty = distance * 0.18;
        layout.labels.forEach(function (other) {
          if (labelBoxesOverlap(bounds, other, 2)) {
            penalty += 100000000 + labelOverlapArea(bounds, other) * 80;
          }
        });
        layout.markers.forEach(function (marker) {
          if (labelBoxesOverlap(bounds, marker, 0)) penalty += 5000000;
        });
        layout.blocks.forEach(function (block) {
          if (labelBoxesOverlap(bounds, block, 0)) penalty += 1000000000;
        });
        layout.tracks.forEach(function (track) {
          var expanded = {
            left: bounds.left - track.pad,
            right: bounds.right + track.pad,
            top: bounds.top - track.pad,
            bottom: bounds.bottom + track.pad
          };
          if (segmentIntersectsBox(track.x1, track.y1, track.x2, track.y2, expanded)) {
            penalty += 400000;
          }
        });
        if (!best || penalty < best.penalty) {
          best = { placement: placement, bounds: bounds, penalty: penalty, distance: distance };
        }
      }
    }
    if (!best) {
      var fallbackDirection = autoLabelDirection(station);
      var fallbackPlacement = fixedLabelPlacement(station, fallbackDirection, radius, metrics);
      best = {
        placement: fallbackPlacement,
        bounds: labelBoundsFor(station, fallbackPlacement, metrics),
        penalty: Infinity,
        distance: 0
      };
    }
    layout.labels.push(best.bounds);
    layout.fixed[station.id] = { placement: best.placement, bounds: best.bounds, metrics: metrics };
    return best.placement;
  }

  function labelMarkup(station, service, layout) {
    if (station.visible === false) return "";
    if (!String(station.name || "").trim()) return "";
    var cached = layout && layout.fixed ? layout.fixed[station.id] : null;
    var metrics = cached ? cached.metrics : stationLabelMetrics(station, service);
    var radius = stationLabelRadius(station, service);
    var placement;
    var mode = "fixed";
    if (cached) {
      placement = cached.placement;
      mode = station.label === "auto" ? "auto" : (station.label === "free" ? "free" : "fixed");
    } else if (station.label === "auto") {
      placement = autoLabelPlacement(station, radius, metrics, layout || createLabelLayout([]));
      mode = "auto";
    } else if (station.label === "free") {
      placement = freeLabelPlacement(station, metrics);
      mode = "free";
    } else {
      placement = fixedLabelPlacement(station, station.label || "e", radius, metrics);
      mode = "fixed";
    }
    var textAnchor = stationLabelTextAnchor(station, placement);
    var dataCenter = labelDataCenter(placement, metrics, textAnchor);
    var parts = [];
    parts.push('<g class="station-label is-' + mode + '" data-station-label="true" data-label-mode="' + mode + '" data-label-center-x="' + formatNumber(dataCenter.x) + '" data-label-center-y="' + formatNumber(dataCenter.y) + '" transform="translate(' + formatNumber(placement.x) + ' ' + formatNumber(placement.y) + ')">');
    parts.push('<text class="station-label-main" font-size="' + metrics.cnSize + '" x="0" y="' + placement.cnY + '" text-anchor="' + textAnchor + '">' + escapeXml(metrics.cn) + '</text>');
    if (metrics.passingAttached) {
      parts.push('<text class="station-label-passing is-attached" x="' + formatNumber(attachedPassingLabelX(metrics, textAnchor)) + '" y="' + (placement.cnY - 1) + '" text-anchor="start">' + STATION_PASSING_LABEL + '</text>');
    }
    if (metrics.hasSecondary) {
      parts.push('<text class="station-label-en" x="0" y="' + placement.enY + '" text-anchor="' + textAnchor + '">' + escapeXml(metrics.en) + '</text>');
    }
    parts.push('</g>');
    return parts.join("");
  }

  function alignAttachedPassingLabels(root) {
    var positions = [];
    root.querySelectorAll(".station-label-passing.is-attached").forEach(function (badge) {
      try {
        var bounds = badge.previousElementSibling.getBBox();
        var x = bounds.x + bounds.width + STATION_PASSING_LABEL_GAP;
        if (bounds.width > 0 && Number.isFinite(x)) positions.push({ badge: badge, x: x });
      } catch (error) {
        // Keep the estimated position if SVG text metrics are unavailable.
      }
    });
    positions.forEach(function (item) {
      item.badge.setAttribute("x", formatNumber(item.x));
    });
  }


  /* ---------- SVG map rendering ---------- */

  function mapStyle(theme) {
    var sans = MAP_FONT;
    var ink = theme.ink;
    var halo = "paint-order:stroke fill;stroke:#fff;stroke-opacity:.94;stroke-linejoin:round;";
    return [
      ".map-surface{fill:" + theme.bg + "}",
      ".map-component,.station-label,.line-tags,.district-badge{font-family:" + sans + ";fill:" + ink + "}",
      ".map-title{font-weight:700;filter:url(#titleShade);" + halo + "stroke-width:.065em;letter-spacing:" + TITLE_LETTER_SPACING + "px}",
      ".map-stat-number{font-weight:800;letter-spacing:-.035em}",
      ".map-subtitle{font-weight:700;" + halo + "stroke-width:.23em;letter-spacing:" + SUBTITLE_LETTER_SPACING + "px;fill:" + ink + "}",
      ".map-stat-label,.legend-key-label{font-weight:700}",
      ".text-box-text{font-family:" + sans + ";font-weight:700;letter-spacing:-.012em;fill:" + ink + ";" + halo + "stroke-width:.175em}",
      ".text-box-text.is-placeholder{fill:" + theme.muted + "}",
      ".line-path,.line-halo,.line-selection,.line-elevated-core,.track-detail{fill:none;stroke-linecap:round;stroke-linejoin:round}",
      ".line-halo{stroke:" + theme.bg + "}",
      ".track-detail{pointer-events:none}",
      ".line-hit{fill:none;stroke:transparent;pointer-events:stroke}",
      ".line-selection,.line-elevated-core,.station-selected-halo,.line-tag-text{pointer-events:none}",
      ".station-label{pointer-events:auto;cursor:grab;user-select:none}",
      ".station-label-main{font-weight:700;letter-spacing:-.35px;" + halo + "stroke-width:2.45}",
      ".station-label-en{font-size:" + STATION_EN_SIZE + "px;font-weight:700;letter-spacing:-.16px;" + halo + "stroke-width:2.15}",
      ".station-label-passing{font-family:" + sans + ";font-size:" + STATION_PASSING_LABEL_SIZE + "px;font-weight:700;fill:#4C4445;" + halo + "stroke-width:2.8}",
      ".district-badge-text{font-weight:700;letter-spacing:-.12px}",
      ".station.is-unopened .station-label{fill:#59585C}",
      ".route-key,.line-tag-code,.external-rail-badge-text{letter-spacing:-.018em;font-variant-numeric:lining-nums tabular-nums}",
      ".external-rail-badge-text,.line-tag-text,.route-key{font-family:" + sans + ";font-weight:750}",
      ".station-hover{opacity:0;transition:opacity 120ms ease}",
      ".station:hover .station-hover{opacity:.12}",
      ".station-select-ring,.line-station-handle{fill:none;stroke:" + theme.accent + ";stroke-width:1.6;pointer-events:none}",
      ".line-station-handle{stroke-opacity:.7;stroke-dasharray:2 2}",
      ".station-hit{fill:transparent;stroke:none;pointer-events:all}",
      ".station{cursor:grab}",
      ".line-tag,.station-icon-badge,.map-component,.editor-only{pointer-events:none}",
      ".guide-line{stroke:" + theme.accent + ";stroke-width:1;stroke-dasharray:4 3;opacity:.72;vector-effect:non-scaling-stroke;pointer-events:none}",
      ".empty-state{font-family:" + sans + "}",
      ".empty-state-title{font-size:17px;font-weight:700;fill:" + ink + "}",
      ".empty-state-copy{font-size:11px;fill:" + theme.muted + "}",
      "@media (prefers-reduced-motion:reduce){.station-hover{transition:none}}"
    ].join("");
  }

  function mapDefinitions(theme, editor) {
    var grid = "";
    if (editor && project.showGrid) {
      grid = '<pattern id="mapGrid" x="-5" y="-5" width="10" height="10" patternUnits="userSpaceOnUse"><circle r=".65" cx="5" cy="5" fill="#5D7A99" opacity=".115"/></pattern>' +
        '<pattern id="mapGridMajor" width="100" height="100" patternUnits="userSpaceOnUse"><path d="M0 5V0H5 M95 0H100V5 M0 95V100H5 M95 100H100V95" fill="none" stroke="#91A6BC" opacity=".32"/></pattern>';
    }
    // Shared SVG resources also ship in standalone files and PNG rasterisation.
    var effects = '<linearGradient id="signLight" x2="0" y2="1">' +
      '<stop stop-color="#fff" stop-opacity=".26"/><stop offset=".24" stop-color="#fff" stop-opacity=".02"/>' +
      '<stop offset=".72" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".11"/></linearGradient>' +
      '<filter id="titleShade" x="-20%" y="-40%" width="145%" height="200%" color-interpolation-filters="sRGB">' +
      '<feDropShadow dx=".35" dy="1.18" stdDeviation="1.1" flood-opacity=".22"/></filter>' +
      '<filter id="sheetShadow" x="-35%" y="-45%" width="185%" height="225%" color-interpolation-filters="sRGB">' +
      '<feDropShadow dx="1.25" dy="1.5" stdDeviation="1.55" flood-color="#24262e" flood-opacity=".32"/></filter>';
    return '<defs>' + effects + grid + '<style>' + mapStyle(theme) + '</style></defs>';
  }

  function componentOffset(field) {
    var value = project[field];
    if (!value || !Number.isFinite(value.x) || !Number.isFinite(value.y)) return { x: 0, y: 0 };
    return { x: value.x, y: value.y };
  }

  function projectContentOffset() {
    return { x: 0, y: 0 };
  }

  function measureContentBounds() {
    if (!el.mapSvg) return null;
    var content = el.mapSvg.querySelector(".map-content");
    if (!content) return null;
    var nodes = content.querySelectorAll(".line-path, .line-tag, .station-ring-normal, .station-transfer-icon, .station-label, .station-label-passing.is-free, .station-icon-badge-disc, .map-component, .text-box-text, .transfer-link, .district-badge, .external-rail-badge, .merged-icon-badge, .through-arrow");
    var minX = Infinity;
    var minY = Infinity;
    var maxX = -Infinity;
    var maxY = -Infinity;
    var found = false;
    nodes.forEach(function (node) {
      if (node.classList && node.classList.contains("is-placeholder")) return;
      var rect;
      try { rect = node.getBoundingClientRect(); } catch (error) { return; }
      if (!rect || (rect.width === 0 && rect.height === 0)) return;
      var topLeft = clientToWorld(rect.left, rect.top);
      var bottomRight = clientToWorld(rect.right, rect.bottom);
      var left = Math.min(topLeft.x, bottomRight.x);
      var right = Math.max(topLeft.x, bottomRight.x);
      var top = Math.min(topLeft.y, bottomRight.y);
      var bottom = Math.max(topLeft.y, bottomRight.y);
      if (![left, top, right, bottom].every(Number.isFinite)) return;
      minX = Math.min(minX, left);
      minY = Math.min(minY, top);
      maxX = Math.max(maxX, right);
      maxY = Math.max(maxY, bottom);
      found = true;
    });
    if (!found) return null;
    return {
      left: minX,
      top: minY,
      right: maxX,
      bottom: maxY,
      width: Math.max(0.1, maxX - minX),
      height: Math.max(0.1, maxY - minY),
      centerX: (minX + maxX) / 2,
      centerY: (minY + maxY) / 2
    };
  }

  function projectSettingNumber(field, fallback, min, max) {
    var value = Number(project[field]);
    if (!Number.isFinite(value)) value = fallback;
    return clamp(value, min, max);
  }

  function projectSettingChoice(field, fallback, allowed) {
    var value = String(project[field] || fallback);
    return allowed.indexOf(value) === -1 ? fallback : value;
  }

  function visibleRouteLines() {
    return project.routeLegendOrder.map(getLine).filter(function (line) { return line && line.visible !== false; });
  }

  function noteLegendItems() {
    var items = [];
    var lines = visibleRouteLines();
    var hasElevated = lines.some(function (line) {
      return lineIntervalPairs(line).some(function (pair) {
        return segmentStatusFor(line, pair.from.id, pair.to.id).elevated;
      });
    });
    var hasUnopenedSegment = lines.some(function (line) {
      return lineIntervalPairs(line).some(function (pair) {
        return segmentStatusFor(line, pair.from.id, pair.to.id).unopened;
      });
    });
    var hasUnopenedLine = lines.some(function (line) { return lineIsFullyUnopened(line); });
    var hasUnopenedStation = project.stations.some(function (station) {
      return stationIsDisplayed(station) && station.unopened === true;
    });
    if (hasElevated) items.push({ type: "elevated", label: "高架" });
    if (lines.some(function (l) { return l.type === "tram"; })) items.push({ type: "tram", label: "有轨电车" });
    if (hasUnopenedSegment) items.push({ type: "unopenedSegment", label: "未开通区间" });
    if (hasUnopenedLine) items.push({ type: "unopenedLine", label: "未开通线路" });
    if (hasUnopenedStation) items.push({ type: "unopenedStation", label: "未开通车站" });
    var usedIcons = {}, railStyles = {};
    project.stations.forEach(function (station) {
      if (!stationIsDisplayed(station)) return;
      stationIcons(station).forEach(function (key) {
        usedIcons[key] = true;
        if (key === "rail") railStyles[effectiveRailStyle(station)] = true;
      });
    });
    Object.keys(STATION_ICON_TYPES).forEach(function (key) {
      if (!usedIcons[key]) return;
      if (key !== "rail") {
        items.push({ type: "icon", key: key, label: STATION_ICON_TYPES[key].name });
        return;
      }
      var styles = Object.keys(RAIL_GLYPHS).filter(function (style) { return railStyles[style]; });
      styles.forEach(function (style) {
        var label = styles.length === 1 ? "火车站" : (style === "newnan" ? "城际站" : "国铁站");
        items.push({ type: "icon", key: key, railStyle: style, label: label });
      });
    });
    return items;
  }

  function componentBlock(model) {
    var pad = 6;
    return {
      left: model.x + (model.leftOffset || 0) - pad,
      right: model.x + (model.leftOffset || 0) + model.width + pad,
      top: model.y - pad,
      bottom: model.y + model.height + pad
    };
  }

  // A clipped white plate and a short offset shade keep lettering legible over a line.
  function captionPlate(x, y, width, height, cut) {
    // The statistics sit on white flags with a diagonal right-hand edge.
    var c = Math.min(height * .85, width * .27, cut * 2);
    var path = 'M0 0H' + (width - 1.75) + 'q3 0 1 2.2L' + (width - c) + ' ' + (height - 1.6) +
      'q-1.6 1.6 -4 1.6H0Z';
    return '<path class="caption-plate" transform="translate(' + x + ' ' + y +
      ')" d="' + path + '" fill="#fff" fill-opacity=".96" filter="url(#sheetShadow)"/>';
  }

  function titleComponentModel() {
    var title = truncateText(displayTitle(), 34);
    var subtitle = project.subtitle ? truncateText(project.subtitle, 96) : "";
    var titleSize = projectSettingNumber("titleFontSize", 48, 24, 84);
    var subtitleSize = projectSettingNumber("subtitleFontSize", 10.5, 7, 28);
    var align = projectSettingChoice("subtitleAlign", "left", ["left", "center", "right"]);
    var titleWidth = estimateTextWidth(title, titleSize);
    var subtitleWidth = subtitle ? estimateTextWidth(subtitle, subtitleSize) : 0;
    var titleAdvance = Math.max(0, titleWidth + Array.from(title).length * TITLE_LETTER_SPACING);
    var subtitleAdvance = subtitleWidth + Array.from(subtitle).length * SUBTITLE_LETTER_SPACING;
    var inset = 2;
    var width = Math.max(titleAdvance, subtitleAdvance) + 2 * inset;
    var leftOffset = -inset - (align === "right" ? Math.max(0, subtitleAdvance - titleAdvance) : 0);
    var titleBaseline = titleSize * .97;
    var subtitleBaseline = titleBaseline + subtitleSize + 5.7;
    var height = (subtitle ? subtitleBaseline : titleBaseline) + Math.max(4, titleSize * .17);
    var offset = componentOffset("titleOffset");
    var titleX = align === "center" ? (width - inset * 2) / 2 : 0;
    var titleAnchor = align === "center" ? "middle" : "start";
    var subtitleX = align === "right" ? titleAdvance : titleX;
    var subtitleAnchor = align === "center" ? "middle" : (align === "right" ? "end" : "start");
    return {
      type: "title",
      width: width,
      leftOffset: leftOffset,
      height: height,
      x: -720 + offset.x,
      y: -444 + offset.y,
      offset: offset,
      title: title,
      subtitle: subtitle,
      titleSize: titleSize,
      subtitleSize: subtitleSize,
      subtitleAlign: align,
      titleX: titleX,
      titleAnchor: titleAnchor,
      subtitleX: subtitleX,
      subtitleAnchor: subtitleAnchor,
      titleBaseline: titleBaseline,
      subtitleBaseline: subtitleBaseline
    };
  }

  function titleComponentMarkup() {
    var model = titleComponentModel();
    var parts = [];
    parts.push('<g class="map-component map-title-component" data-map-component="title" data-component-x="' + formatNumber(model.offset.x) + '" data-component-y="' + formatNumber(model.offset.y) + '" transform="translate(' + formatNumber(model.x) + ' ' + formatNumber(model.y) + ')" aria-label="标题与副标题">');
    parts.push('<text class="map-title" x="' + formatNumber(model.titleX) + '" y="' + formatNumber(model.titleBaseline) + '" text-anchor="' + model.titleAnchor + '" style="font-size:' + formatNumber(model.titleSize) + 'px">' + escapeXml(model.title) + '</text>');
    if (model.subtitle) {
      parts.push('<text class="map-subtitle" x="' + formatNumber(model.subtitleX) + '" y="' + formatNumber(model.subtitleBaseline) + '" text-anchor="' + model.subtitleAnchor + '" style="font-size:' + formatNumber(model.subtitleSize) + 'px">' + escapeXml(model.subtitle) + '</text>');
    }
    parts.push('</g>');
    return parts.join("");
  }

  function alignRightSubtitle(root) {
    var subtitle = root.querySelector('.map-title-component .map-subtitle[text-anchor="end"]');
    if (!subtitle) return;
    var title = subtitle.parentNode.querySelector(".map-title");
    if (!title) return;
    try {
      var titleBounds = title.getBBox();
      var subtitleBounds = subtitle.getBBox();
      var shift = titleBounds.x + titleBounds.width - subtitleBounds.x - subtitleBounds.width;
      if (Number.isFinite(shift) && titleBounds.width > 0 && subtitleBounds.width > 0) {
        var currentX = Number(subtitle.getAttribute("x"));
        subtitle.setAttribute("x", formatNumber(currentX + shift));
      }
    } catch (error) {
      // Keep the estimated position if SVG text metrics are unavailable.
    }
  }

  function statsComponentModel() {
    var numberSize = projectSettingNumber("statsFontSize", 20, 10, 40);
    var labelSize = Math.max(7, numberSize * .435);
    var vertical = projectSettingChoice("statsLayout", "horizontal", ["horizontal", "vertical"]) === "vertical";
    var numberGap = Math.max(2, numberSize * 0.12);
    var itemGap = 5;
    var stats = [
      { value: String(project.lines.length), label: "条线路" },
      { value: String(project.stations.length), label: "座车站" },
      { value: String(countInterchanges()), label: "座换乘站" }
    ];
    var items = stats.map(function (item) {
      var valueWidth = estimateTextWidth(item.value, numberSize);
      var labelWidth = estimateTextWidth(item.label, labelSize);
      return {
        value: item.value,
        label: item.label,
        valueWidth: valueWidth,
        labelWidth: labelWidth,
        width: valueWidth + numberGap + labelWidth + numberSize * 1.38
      };
    });
    var contentWidth = vertical
      ? Math.max.apply(null, items.map(function (item) { return item.width; }))
      : items.reduce(function (sum, item) { return sum + item.width; }, 0) + itemGap * (items.length - 1);
    var width = contentWidth;
    var rowHeight = numberSize * 1.54;
    var height = vertical ? items.length * rowHeight : rowHeight;
    var offset = componentOffset("statsOffset");
    return {
      type: "stats",
      x: 720 - width + offset.x,
      y: -444 + offset.y,
      width: width,
      height: height,
      offset: offset,
      numberSize: numberSize,
      labelSize: labelSize,
      numberGap: numberGap,
      itemGap: itemGap,
      vertical: vertical,
      items: items,
      rowHeight: rowHeight
    };
  }

  function statsComponentMarkup() {
    var model = statsComponentModel();
    var parts = [];
    parts.push('<g class="map-component map-stats-component" data-map-component="stats" data-component-x="' + formatNumber(model.offset.x) + '" data-component-y="' + formatNumber(model.offset.y) + '" transform="translate(' + formatNumber(model.x) + ' ' + formatNumber(model.y) + ')" aria-label="线网统计">');
    var cursor = 0;
    model.items.forEach(function (item, index) {
      var w = model.vertical ? model.width : item.width;
      var left = model.vertical ? 0 : cursor;
      var top = model.vertical ? index * model.rowHeight : 0;
      var x = left + model.numberSize * 0.35;
      var y = top + model.numberSize * 1.07;
      parts.push(captionPlate(left, top, w, model.rowHeight - 3, model.numberSize * 0.43));
      parts.push('<text class="map-stat-number" x="' + formatNumber(x) + '" y="' + formatNumber(y) + '" style="font-size:' + formatNumber(model.numberSize) + 'px">' + escapeXml(item.value) + '</text>');
      parts.push('<text class="map-stat-label" x="' + formatNumber(x + item.valueWidth + model.numberGap) + '" y="' + formatNumber(y) + '" style="font-size:' + formatNumber(model.labelSize) + 'px">' + escapeXml(item.label) + '</text>');
      if (!model.vertical) cursor += item.width + model.itemGap;
    });
    parts.push('</g>');
    return parts.join("");
  }

  function sortedLinesForRender() {
    return orderedLinesByLayer();
  }

  // A viaduct has two white hairlines along the rail. Trams have an open centre.
  function trackStroke(d, color, width, elevated, unopened, tram) {
    var status = (unopened ? " is-unopened" : "") + (elevated ? " is-elevated" : "") + (tram ? " is-tram" : "");
    var w = width;
    function stroke(cls, ink, size, pattern, opacity) {
      return '<path class="' + cls + '" d="' + d + '" stroke="' + escapeXml(ink) + '" stroke-width="' +
        formatNumber(size) + '"' + (opacity ? ' stroke-opacity="' + opacity + '"' : '') + (pattern ? ' stroke-dasharray="' + pattern + '" style="stroke-linecap:butt"' : '') + '/>';
    }
    var parts = [];
    var rail = "line-path" + status;
    var dash = unopened ? formatNumber(w * 1.78) + " " + formatNumber(w * .43) : "";
    if (unopened) parts.push(stroke("track-detail", color, w, "", .29));
    parts.push(stroke(rail, color, w, dash));
    if (tram) {
      if (elevated) parts.push(stroke("line-elevated-core", "#321425", w, dash, .29));
      parts.push(stroke("track-detail", "#fff", w * .4));
    } else if (elevated) {
      parts.push(stroke("line-elevated-core", "#fff", w * .76, dash));
      parts.push(stroke("track-detail", color, w * .49, dash));
    }
    return '<g class="track-section"' + (unopened ? ' opacity="' + (tram ? .91 : .78) + '"' : '') + '>' + parts.join("") + '</g>';
  }

  function lineMarkup(line, theme, editor) {
    if (line.visible === false) return "";
    var styledPaths = (line.loop || lineHasStyledSegments(line)) ? buildLineSegmentPaths(line) : [];
    var d = styledPaths.length ? styledPaths.map(function (entry) { return entry.d; }).join(" ") : pathDataForLine(line);
    if (!d) return "";
    var selected = editor && ui.selection && ui.selection.type === "line" && ui.selection.id === line.id;
    var parts = [];
    parts.push('<g class="line-group' + (selected ? ' is-selected' : '') + '" data-line-id="' + escapeXml(line.id) + '">');
    parts.push('<title>' + escapeXml(displayLineName(line)) + '</title>');
    if (selected) {
      parts.push('<path class="line-selection" d="' + d + '" stroke="' + theme.accent + '" stroke-width="' + (line.width + 9) + '" opacity=".19"/>');
    }
    parts.push('<path class="line-halo" d="' + d + '" stroke-width="' + (line.width + 1.15) + '"/>');
    if (!styledPaths.length) styledPaths.push({ d: d });
    styledPaths.forEach(function (segment) {
      parts.push(trackStroke(segment.d, line.color, line.width, segment.elevated, segment.unopened, line.type === "tram"));
    });
    if (editor) {
      parts.push('<path class="line-hit" d="' + d + '" stroke-width="' + Math.max(24, line.width + 16) + '"></path>');
    }
    parts.push('</g>');
    return parts.join("");
  }

  // One sign system for route numbers, names, tram plates, connecting railways and the key.
  function signFace(x, y, w, h, color, radius, className, outline, planned) {
    var box = ' x="' + formatNumber(x) + '" y="' + formatNumber(y) + '" width="' + formatNumber(w) +
      '" height="' + formatNumber(h) + '" rx="' + formatNumber(radius) + '"';
    // A shallow dark glaze makes small white numerals readable on pastel inks.
    var face = '<rect class="' + className + '"' + box + ' fill="' + escapeXml(color) + '" stroke="' +
      escapeXml(outline || "#fff") + '" stroke-width="1.3" paint-order="stroke fill"/>';
    var finish = '<rect' + box + ' fill="url(#signLight)" stroke="#181620" stroke-width=".48" stroke-opacity=".23"/>';
    var glaze = lineTagTextColor(color) === "#fff" ? '<rect' + box + ' fill="#240C14" opacity=".105"/>' : '';
    return face + glaze + finish + (planned ? '<path d="M' + formatNumber(x + 2) + ' ' + formatNumber(y + h - 1.25) +
      'h' + formatNumber(w - 4) + '" fill="none" stroke="white" stroke-width=".78" stroke-dasharray="2.1 1.3"/>' : "");
  }

  // Keep every letter and digit on the same baseline and scale the complete code together.
  function signNumber(code, x, y, w, h, fill, className) {
    var size = h * .96;
    var sx = Math.min(1, w / Math.max(1, estimateTextWidth(code, size) * 1.04));
    return '<text class="' + className + '" transform="translate(' + formatNumber(x) + ' ' + formatNumber(y + h * .335) +
      ') scale(' + formatScale(sx) + ' 1)" text-anchor="middle" font-size="' + formatNumber(size) +
      '" fill="' + escapeXml(fill) + '">' + escapeXml(code) + '</text>';
  }

  function routePlate(code, width, height, color, isKey) {
    return signFace(0, 0, width, height, color, height * .16, isKey ? "route-key-bg" : "line-tag-bg") +
      signNumber(code, width / 2, height / 2, width - height * .25, height * .93, lineTagTextColor(color),
        isKey ? "route-key" : "line-tag-text line-tag-code");
  }

  function routeSign(entry) {
    var x = entry.center.x - entry.width / 2, y = entry.center.y - entry.height / 2;
    return '<g transform="translate(' + formatNumber(x) + ' ' + formatNumber(y) + ')">' +
      routePlate(entry.code, entry.width, entry.height, entry.fill, false) + '</g>';
  }

  function lineTagsMarkup(theme, labelLayout) {
    if (!labelLayout || !labelLayout.lineTags || !labelLayout.lineTags.length) return "";
    var parts = ['<g class="line-tags">'];
    labelLayout.lineTags.forEach(function (entry) {
      var center = entry.center;
      var width = entry.width;
      var height = entry.height;
      var tram = entry.line.type === "tram";
      var label = (tram ? "有轨电车 " : "线路编号 ") + entry.code;
      parts.push('<g class="line-tag' + (tram ? ' is-tram' : '') + '" data-line-id="' + escapeXml(entry.lineId) + '" data-tag-index="' + entry.tagIndex + '" data-tag-mode="' + entry.mode + '" data-tag-center-x="' + formatNumber(center.x) + '" data-tag-center-y="' + formatNumber(center.y) + '" data-tag-width="' + formatNumber(width) + '" data-tag-height="' + formatNumber(height) + '" aria-label="' + escapeXml(label) + '">');
      parts.push('<title>' + escapeXml(label) + '</title>' + routeSign(entry) + '</g>');
    });
    parts.push('</g>');
    return parts.join("");
  }

  function pictogram(key, x, y, size, unopened, railStyle) {
    var glyph = key === "rail" ? RAIL_GLYPHS[railStyle] : STATION_GLYPHS[key];
    if (!glyph) return "";
    var scale = size / 24;
    return '<g class="station-pictogram" transform="translate(' + formatNumber(x) + ' ' + formatNumber(y) +
      ') scale(' + formatScale(scale) + ')"' + (unopened ? ' opacity=".89"' : '') + '>' +
      '<rect class="station-icon-badge-disc" x="-12" y="-12" width="24" height="24" rx="2" fill="' + (glyph.background || "#fff") + '" stroke="' +
      glyph.color + '" stroke-width="1.5"/>' +
      '<g class="station-symbol" fill="' + glyph.color + '" color="' + glyph.color +
      '" transform="scale(.94) translate(-12 -12)" pointer-events="none">' + glyph.body + '</g></g>';
  }

  function connectionRow(key, x, y, metrics, codes, station) {
    var cx = x + metrics.iconSize / 2;
    var result = pictogram(key, cx, y, metrics.iconSize - .85, station.unopened, effectiveRailStyle(station));
    codes.forEach(function (code) {
      var left = x + metrics.iconSize + metrics.gap + code.x;
      result += signFace(left, y - 8, code.width, 16, code.color, 2.45, "external-code", "#fff");
      result += signNumber(code.text, left + code.width / 2, y, code.width - 2.7,
        metrics.fontSize * 1.28, lineTagTextColor(code.color), "external-rail-badge-text");
    });
    return result;
  }

  function stationIconBadgeMarkup(entry, theme, editor) {
    var center = entry.center;
    var station = entry.station;
    var label = displayStationName(station) + " · " + entry.typeName;
    var unopenedClass = station.unopened ? " is-unopened" : "";
    var parts = [];
    parts.push('<g class="station-icon-badge' + unopenedClass + '" data-station-id="' + escapeXml(entry.stationId) + '" data-icon-key="' + escapeXml(entry.iconKey) + '" data-icon-mode="' + entry.mode + '" data-icon-center-x="' + formatNumber(center.x) + '" data-icon-center-y="' + formatNumber(center.y) + '" transform="translate(' + formatNumber(center.x) + ' ' + formatNumber(center.y) + ')" aria-label="' + escapeXml(label) + '">');
    parts.push('<title>' + escapeXml(label) + '</title>');
    if (editor) parts.push('<circle class="station-icon-hit" r="10" fill="transparent" pointer-events="all"/>');
    parts.push(pictogram(entry.iconKey, 0, 0, STATION_ICON_BADGE_RADIUS * 2 - 1, station.unopened, effectiveRailStyle(station)));
    parts.push('</g>');
    return parts.join("");
  }

  function stationIconsMarkup(theme, editor, labelLayout) {
    var entries = labelLayout && labelLayout.icons ? labelLayout.icons : [];
    if (!entries.length) return "";
    return '<g class="station-icon-layer">' + entries.map(function (entry) {
      return stationIconBadgeMarkup(entry, theme, editor);
    }).join("") + '</g>';
  }

  // Platform dots are solid ink inside a clean white rim. A reserved stop is grey.
  function stopSymbol(color, unopened, scale, plain, tram) {
    var rim = plain || tram ? (unopened ? "#77767b" : "#211f21") : "#fff";
    var core = unopened ? (tram ? "#E6E4E5" : "#A8A4AA") : (tram || plain ? "#fff" : escapeXml(color));
    return '<circle class="station-ring-normal' + (unopened ? ' is-unopened' : '') + '" r="' +
      formatNumber((plain ? 6.25 : tram ? 5.85 : 5.48) * scale) + '" fill="' + core + '" stroke="' + rim +
      '" stroke-width="' + formatNumber((plain ? 2.45 : tram ? 2 : 2.75) * scale) + '"/>';
  }

  // Use the actual track tangents, including curved segments and virtual nodes.
  // Compute these once per line during a render, not once per interchange.
  function stationBearings(line, cache) {
    if (cache.has(line)) return cache.get(line);
    var bearings = new Map();
    function add(node, direction) {
      if (!node || !direction || node.nodeType !== "station") return;
      var v = bearings.get(node.id) || { x: 0, y: 0 };
      // Double the angles so the two ends of a straight track reinforce one another.
      var a = Math.atan2(direction.y, direction.x) * 2;
      v.x += Math.cos(a);
      v.y += Math.sin(a);
      bearings.set(node.id, v);
    }
    buildLineIntervalGeometries(line).forEach(function (geom) {
      if (!geom || !geom.interval) return;
      add(geom.interval.from, geom.startDir);
      add(geom.interval.to, geom.endDir);
    });
    cache.set(line, bearings);
    return bearings;
  }

  function interchangePlatform(station, service, cache) {
    if (service.transferLines.length < 2) {
      return { angle: 0, colors: service.transferLines.concat(service.externalRailways).map(function (line) { return line.color; }) };
    }
    var axes = service.transferLines.map(function (line) {
      var v = stationBearings(line, cache).get(station.id);
      var angle = v && Math.hypot(v.x, v.y) > .01 ? Math.atan2(v.y, v.x) * 90 / Math.PI : 0;
      return { angle: angle, color: line.color };
    });
    // Use the flatter track at crossings, and span both tracks at parallel platforms.
    axes.sort(function (a, b) { return Math.abs(a.angle) - Math.abs(b.angle); });
    var angle = axes[0].angle;
    if (axes.every(function (axis) {
      return Math.abs(Math.sin((axis.angle - angle) * Math.PI / 180)) < .32;
    })) angle += angle > 0 ? -90 : 90;
    var colors = axes.map(function (axis) { return axis.color; });
    service.externalRailways.forEach(function (rail) { colors.push(rail.color); });
    return { angle: angle, colors: colors };
  }

  function interchangeMarkup(service, unopened, station, index, cache) {
    var platform = interchangePlatform(station, service, cache);
    var scale = service.tramOnly ? TRAM_STATION_MARKER_SCALE : 1;
    var id = "transfer-ink-" + index;
    var stops = platform.colors.map(function (color, i, colors) {
      var offset = .11 + .78 * i / (colors.length - 1);
      return '<stop offset="' + formatScale(offset) + '" stop-color="' + escapeXml(color) + '"/>';
    }).join("");
    // Xi'an 3.0: a 33 × 26 dark silhouette, a fine white inset and a solid gradient centre.
    return '<g class="station-transfer-icon' + (unopened ? ' is-unopened' : '') +
      '" transform="rotate(' + formatNumber(platform.angle) + ') scale(' + scale + ')" pointer-events="none">' +
      '<defs><linearGradient id="' + id + '">' + stops + '</linearGradient></defs>' +
      '<rect class="station-transfer-disc" x="-9.7" y="-7.65" width="19.4" height="15.3" rx="7.65"' +
      ' fill="' + (unopened ? "#59585C" : "#201E20") + '" stroke="#fff" stroke-width="2" paint-order="stroke fill"/>' +
      '<rect x="-6.7" y="-4.65" width="13.4" height="9.3" rx="4.65" fill="#fff"/>' +
      '<rect class="station-transfer-core" x="-5.2" y="-3.15" width="10.4" height="6.3" rx="3.15"' +
      ' fill="url(#' + id + ')"/></g>';
  }

  function districtBadgesMarkup(theme, editor, labelLayout) {
    var entries = labelLayout && labelLayout.districtBadges ? labelLayout.districtBadges : [];
    if (!entries.length) return "";
    var parts = ['<g class="district-badge-layer">'];
    entries.forEach(function (entry) {
      var metrics = entry.metrics;
      var station = entry.station;
      var selected = editor && ui.selection && ui.selection.type === "station" && ui.selection.id === station.id;
      parts.push('<g class="district-badge' + (selected ? ' is-selected' : '') + '" data-district-station-id="' + escapeXml(station.id) + '" data-district-center-x="' + formatNumber(entry.center.x) + '" data-district-center-y="' + formatNumber(entry.center.y) + '" transform="translate(' + formatNumber(entry.center.x) + ' ' + formatNumber(entry.center.y) + ')" aria-label="行政区 ' + escapeXml(metrics.text) + '">');
      parts.push('<title>行政区：' + escapeXml(metrics.text) + ' · 可拖动</title>');
      var refs = linesForStation(station.id).filter(function (line) { return line.visible !== false; });
      var route = refs.find(function (line) { return line.type !== "tram"; }) || refs[0];
      var ink = selected ? theme.accent : (route ? route.color : theme.muted);
      parts.push('<rect class="district-badge-bg" x="' + (-metrics.width / 2) + '" y="' + (-metrics.height / 2) +
        '" width="' + metrics.width + '" height="' + metrics.height + '" rx="' + metrics.radius +
        '" fill="#fff" fill-opacity=".95" stroke="' + ink + '" stroke-width="1.15"/>');
      parts.push('<text class="district-badge-text" fill="' + ink + '" x="0" y="' + formatNumber(metrics.textY) + '" text-anchor="middle" style="font-size:' + formatNumber(metrics.fontSize) + 'px">' + escapeXml(metrics.text) + '</text>');
      parts.push('</g>');
    });
    parts.push('</g>');
    return parts.join("");
  }

  function externalRailBadgesMarkup(theme, editor, labelLayout) {
    var entries = labelLayout && labelLayout.externalRailBadges ? labelLayout.externalRailBadges : [];
    if (!entries.length) return "";
    var parts = ['<g class="external-rail-badge-layer">'];
    entries.forEach(function (entry) {
      var metrics = entry.metrics;
      var station = entry.station;
      var fullLabel = metrics.fullCodes ? "火车站，域外铁路：" + metrics.fullCodes : "火车站，暂无域外铁路";
      parts.push('<g class="external-rail-badge rail-station-badge" data-rail-station-id="' + escapeXml(station.id) + '" data-icon-key="rail" data-icon-mode="' + (entry.mode || "auto") + '" data-icon-center-x="' + formatNumber(entry.center.x) + '" data-icon-center-y="' + formatNumber(entry.center.y) + '" transform="translate(' + formatNumber(entry.center.x) + ' ' + formatNumber(entry.center.y) + ')" aria-label="' + escapeXml(fullLabel) + '">');
      parts.push('<title>' + escapeXml(fullLabel) + '</title>');
      parts.push(connectionRow("rail", -metrics.width / 2, 0, metrics, metrics.entries, station));
      parts.push('</g>');
    });
    parts.push('</g>');
    return parts.join("");
  }

  function mergedIconBadgesMarkup(theme, editor, labelLayout) {
    var entries = labelLayout && labelLayout.mergedIconBadges ? labelLayout.mergedIconBadges : [];
    if (!entries.length) return "";
    var parts = ['<g class="merged-icon-badge-layer">'];
    entries.forEach(function (entry) {
      var metrics = entry.metrics;
      var station = entry.station;
      var iconNames = metrics.items.map(function (item) { return item.typeName; });
      var label = displayStationName(station) + " · " + iconNames.join("、") + (metrics.fullCodes ? " · 域外铁路：" + metrics.fullCodes : "");
      parts.push('<g class="merged-icon-badge" data-merged-station-id="' + escapeXml(station.id) + '" data-icon-key="merge" data-icon-mode="' + (entry.mode || "auto") + '" data-icon-center-x="' + formatNumber(entry.center.x) + '" data-icon-center-y="' + formatNumber(entry.center.y) + '" transform="translate(' + formatNumber(entry.center.x) + ' ' + formatNumber(entry.center.y) + ')" aria-label="' + escapeXml(label) + '">');
      parts.push('<title>' + escapeXml(label) + '</title>');
      var cursor = -metrics.width / 2;
      metrics.items.forEach(function (item, index) {
        var x = metrics.vertical ? -item.contentWidth / 2 : cursor + metrics.padding;
        var y = metrics.vertical ? -metrics.height / 2 + (index + 0.5) * metrics.rowHeight : 0;
        parts.push(connectionRow(item.key, x, y, metrics, item.codes, station));
        cursor += item.cellWidth;
      });
      parts.push('</g>');
    });
    parts.push('</g>');
    return parts.join("");
  }

  function textBoxesMarkup(theme, editor) {
    var boxes = project.textBoxes || [];
    if (!boxes.length) return "";
    var parts = ['<g class="text-box-layer">'];
    boxes.forEach(function (box) {
      var metrics = textBoxMetrics(box);
      var selected = editor && ui.selection && ui.selection.type === "textbox" && ui.selection.id === box.id;
      var text = String(box.text == null ? "" : box.text).replace(/\r\n/g, "\n");
      var placeholder = !text;
      if (!text && !editor) return;
      var lines = placeholder ? ["输入文本"] : text.split("\n").slice(0, 40);
      var fontConfig = TEXT_BOX_FONTS[textBoxFontKey(box)] || TEXT_BOX_FONTS.default;
      var textColor = placeholder ? theme.muted : textBoxTextColor(box, theme);
      parts.push('<g class="text-box' + (selected ? ' is-selected' : '') + '" data-textbox-id="' + escapeXml(box.id) + '" data-textbox-width="' + formatNumber(metrics.width) + '" data-textbox-height="' + formatNumber(metrics.height) + '" transform="translate(' + formatNumber(box.x) + ' ' + formatNumber(box.y) + ')" aria-label="文本框">');
      if (editor) {
        if (selected || placeholder) parts.push('<rect class="text-box-frame" width="' + formatNumber(metrics.width) + '" height="' +
          formatNumber(metrics.height) + '" fill="none" stroke="' + (selected ? theme.accent : theme.faint) + '" stroke-dasharray="4 2"/>');
        parts.push('<rect class="text-box-hit" width="' + formatNumber(metrics.width) + '" height="' + formatNumber(metrics.height) + '" fill="transparent"/>');
      }
      parts.push('<text class="text-box-text' + (placeholder ? ' is-placeholder' : '') + '" x="5" y="' + formatNumber(4 + metrics.fontSize) + '" style="font-size:' + formatNumber(metrics.fontSize) + 'px;font-family:' + escapeXml(fontConfig.stack) + ';fill:' + escapeXml(textColor) + '" xml:space="preserve">');
      lines.forEach(function (line, index) {
        parts.push('<tspan x="5" y="' + formatNumber(4 + metrics.fontSize + index * metrics.lineHeight) + '">' + escapeXml(line || " ") + '</tspan>');
      });
      parts.push('</text>');
      parts.push('</g>');
    });
    parts.push('</g>');
    return parts.join("");
  }

  function virtualNodesMarkup(theme, editor) {
    if (!editor) return "";
    var nodes = project.virtualNodes || [];
    if (!nodes.length) return "";
    var parts = ['<g class="virtual-node-layer">'];
    nodes.forEach(function (node) {
      var connected = project.lines.filter(function (line) { return lineContainsVirtual(line, node.id); });
      var selected = ui.selection && ui.selection.type === "virtual" && ui.selection.id === node.id;
      var label = "虚拟节点" + (connected.length ? "，连接 " + connected.length + " 条线路" : "，尚未接入线路");
      parts.push('<g class="virtual-node' + (selected ? ' is-selected' : '') + '" data-virtual-id="' + escapeXml(node.id) + '" transform="translate(' + formatNumber(node.x) + ' ' + formatNumber(node.y) + ')" aria-label="' + escapeXml(label) + '">');
      parts.push('<title>' + escapeXml(label) + '</title>');
      parts.push('<circle class="virtual-node-hit" cx="0" cy="0" r="15"></circle>');
      if (selected) parts.push('<rect class="virtual-node-selection" x="-8" y="-8" width="16" height="16" stroke="' + theme.accent + '"/>');
      parts.push('<rect class="virtual-node-shape" transform="rotate(45)" x="-4" y="-4" width="8" height="8" fill="white" stroke="' + theme.accent + '" stroke-width="1.4"/>');
      parts.push('<path d="M-2 0H2M0 -2V2" stroke="' + theme.accent + '" stroke-width="1.3"/>');
      parts.push('</g>');
    });
    parts.push('</g>');
    return parts.join("");
  }

  function stationMarkup(station, theme, editor, labelLayout, index, bearings) {
    if (station.visible === false) return "";
    var refs = linesForStation(station.id);
    var visibleRefs = refs.filter(function (line) { return line.visible !== false; });
    if (refs.length && visibleRefs.length === 0) return "";
    var service = stationService(station, refs);
    var transfer = service.transferLineCount > 1;
    var plainTransfer = transfer && station.plainTransfer === true;
    var unopened = station.unopened === true;
    var iconNames = stationIconNames(station);
    var primaryLine = visibleRefs.find(function (line) { return line.type !== "tram"; }) || visibleRefs[0];
    var markerColor = transfer ? theme.ink : (primaryLine ? primaryLine.color : theme.faint);
    var selected = editor && ui.selection && ui.selection.type === "station" && ui.selection.id === station.id;
    var labelNames = refs.map(function (line) { return displayLineName(line); });
    var aria = displayStationName(station) + (iconNames.length ? "，" + iconNames.join("、") : "") + (transfer ? "，换乘站" : "，车站") + (unopened ? "，未开通" : "") + (station.passing === true ? "，" + STATION_PASSING_LABEL : "") + (labelNames.length ? "，" + labelNames.join("、") : "");
    var hoverRadius = transfer ? 12 : 9;
    var hitRadius = transfer ? 13 : 10;
    var parts = [];
    parts.push('<g class="station' + (selected ? ' is-selected' : '') + (unopened ? ' is-unopened' : '') + '" data-station-id="' + escapeXml(station.id) + '" aria-label="' + escapeXml(aria) + '">');
    parts.push('<title>' + escapeXml(aria) + '</title>');
    if (editor) {
      parts.push('<circle class="station-hover" r="' + hoverRadius + '" fill="' + escapeXml(markerColor) + '"/>');
      parts.push('<circle class="station-hit" r="' + hitRadius + '"/>');
    }
    if (transfer && !plainTransfer) {
      parts.push(interchangeMarkup(service, unopened, station, index, bearings));
    } else {
      parts.push(stopSymbol(markerColor, unopened, service.tramOnly ? TRAM_STATION_MARKER_SCALE : 1, plainTransfer, service.tramOnly));
    }
    var selectedLine = getSelectedLine();
    var belongsToSelectedLine = selectedLine && refs.some(function (line) { return line.id === selectedLine.id; });
    if (editor && belongsToSelectedLine && !selected) {
      parts.push('<circle class="line-station-handle" cx="0" cy="0" r="' + (transfer ? 11 : 8) + '"></circle>');
    }
    if (selected) {
      var selectionRadius = transfer ? 12.5 : 9;
      parts.push('<circle class="station-selected-halo" cx="0" cy="0" r="' + selectionRadius + '" fill="' + theme.accent + '" opacity="0.11"></circle>');
      parts.push('<circle class="station-select-ring" cx="0" cy="0" r="' + selectionRadius + '"></circle>');
    }
    parts.push(labelMarkup(station, service, labelLayout));
    if (station.passing === true && station.passingOffset) {
      var passingOffset = clampPassingLabelOffset(station, station.passingOffset);
      parts.push('<text class="station-label-passing is-free" x="' + formatNumber(passingOffset.x) + '" y="' + formatNumber(passingOffset.y) + '" text-anchor="start">' + STATION_PASSING_LABEL + '</text>');
    }
    parts.push('</g>');
    return '<g transform="translate(' + formatNumber(station.x) + ' ' + formatNumber(station.y) + ')">' + parts.join("") + '</g>';
  }

  function stationsMarkup(theme, editor, labelLayout) {
    var bearings = new Map();
    var sorted = project.stations.slice().sort(function (a, b) {
      if (a.y !== b.y) return a.y - b.y;
      return a.x - b.x;
    });
    var resolvedLayout = labelLayout || createLabelLayout(sorted.filter(stationIsDisplayed));
    return '<g class="station-layer">' + sorted.map(function (station, index) {
      return stationMarkup(station, theme, editor, resolvedLayout, index, bearings);
    }).join("") + '</g>';
  }

  // The route grid is anchored at its lower left, just like saved project offsets.
  function routeLegendComponentModel() {
    var lines = visibleRouteLines();
    var columns = clamp(Math.round(projectSettingNumber("routeLegendColumns", 2, 1, MAX_LINES)), 1, Math.max(1, lines.length));
    var rows = Math.ceil(lines.length / columns);
    var f = projectSettingNumber("routeLegendFontSize", 11, 7, 22);
    var plateHeight = f * 1.2, gap = f * .27;
    var height = rows ? rows * (plateHeight + gap) - gap : 0;
    var width = 0, x = 0;
    var items = lines.map(function (line, index) {
      if (index % columns === 0) x = 0;
      var code = String(line.code || "").trim() || "–";
      var item = { code: code, color: line.color, width: routePlateWidth(code, plateHeight),
        x: x, y: Math.floor(index / columns) * (plateHeight + gap) };
      width = Math.max(width, x + item.width);
      x += item.width + gap;
      return item;
    });
    var offset = componentOffset("routeLegendOffset");
    return {
      type: "routeLegend", x: -720 + offset.x, y: 454 - height + offset.y, offset: offset,
      width: width, height: height, fontSize: f, plateHeight: plateHeight,
      columns: columns, rows: rows, items: items
    };
  }

  function notesLegendComponentModel() {
    var items = noteLegendItems();
    var fontSize = projectSettingNumber("noteLegendFontSize", 10, 7, 22);
    var columns = projectSettingNumber("noteLegendColumns", 2, 1, MAX_STATIONS);
    var symbolWidth = fontSize * 2.15;
    var symbolGap = fontSize * .44;
    var rowHeight = fontSize * 1.74;
    var gap = fontSize * 1.15;
    columns = clamp(Math.round(columns), 1, Math.max(1, items.length));
    var rows = Math.ceil(items.length / columns);
    var data = [], cursor = 0, start = 0;
    for (var i = 0; i < columns; i++) {
      var count = Math.ceil((items.length - start) / (columns - i));
      if (!count) break;
      var slice = items.slice(start, start + count);
      start += count;
      var w = slice.reduce(function (width, item) {
        return Math.max(width, estimateTextWidth(item.label, fontSize) + symbolWidth + symbolGap + 3);
      }, 0);
      data.push({ x: cursor, width: w, items: slice });
      cursor += w + gap;
    }
    var width = Math.max(0, cursor - gap);
    var height = rows * rowHeight;
    var offset = componentOffset("notesLegendOffset");
    return {
      type: "notesLegend", x: 720 - width + offset.x, y: 464 - height + offset.y,
      width: width, height: height, offset: offset, fontSize: fontSize, symbolWidth: symbolWidth,
      symbolGap: symbolGap, rowHeight: rowHeight, columnGap: gap, columns: columns,
      rows: rows, columnsData: data, items: items
    };
  }

  function legendPaper(model) {
    var pad = model.type === "routeLegend" ? model.fontSize * .32 : 0;
    var x = pad || 4.3, y = pad || 3;
    return '<rect class="legend-sheet" x="' + formatNumber(-x) + '" y="' + formatNumber(-y) +
      '" width="' + formatNumber(model.width + 2 * x) + '" height="' + formatNumber(model.height + 2 * y) +
      '" rx="' + formatNumber(pad || 3.4) + '" fill="#fff" fill-opacity=".953" filter="url(#sheetShadow)"/>';
  }

  function unopenedLineKey(x, y, w, h, color) {
    var plate = signFace(x, y - h / 2, w, h, color, h * .155, "route-key-bg", "#fff", true);
    return plate + signNumber("1", x + w / 2, y - .4, w - 2.2, h * .91, lineTagTextColor(color), "route-key");
  }

  function routeLegendComponentMarkup(editor) {
    var model = routeLegendComponentModel();
    if (!model.items.length) return "";
    var parts = [];
    parts.push('<g class="map-component map-route-legend" data-map-component="routeLegend" data-component-x="' + formatNumber(model.offset.x) + '" data-component-y="' + formatNumber(model.offset.y) + '" transform="translate(' + formatNumber(model.x) + ' ' + formatNumber(model.y) + ')" aria-label="线路图例">');
    if (editor) parts.push('<title>单击调整图例顺序，拖动移动图例</title>');
    parts.push(legendPaper(model));
    model.items.forEach(function (item) {
      parts.push('<g class="route-legend-entry" transform="translate(' + formatNumber(item.x) + ' ' +
        formatNumber(item.y) + ')" aria-label="' + escapeXml(item.code) + '">');
      parts.push(routePlate(item.code, item.width, model.plateHeight, item.color, true));
      parts.push('</g>');
    });
    parts.push('</g>');
    return parts.join("");
  }

  function notesLegendComponentMarkup(theme) {
    var model = notesLegendComponentModel();
    if (!model.items.length) return "";
    var parts = [];
    parts.push('<g class="map-component map-notes-legend" data-map-component="notesLegend" data-component-x="' + formatNumber(model.offset.x) + '" data-component-y="' + formatNumber(model.offset.y) + '" transform="translate(' + formatNumber(model.x) + ' ' + formatNumber(model.y) + ')" aria-label="注释图例">');
    var f = model.fontSize;
    parts.push(legendPaper(model));
    model.columnsData.forEach(function (column) {
      column.items.forEach(function (item, row) {
        var x = column.x, y = model.rowHeight * (row + .5);
        var cx = x + model.symbolWidth / 2;
        if (item.type === "icon") {
          parts.push(pictogram(item.key, cx, y, f * 1.23, false, item.railStyle));
        } else if (item.type === "unopenedLine") {
          parts.push(unopenedLineKey(x, y, model.symbolWidth, f * 1.1, theme.ink));
        } else if (item.type === "unopenedStation") {
          parts.push('<g transform="translate(' + formatNumber(cx) + ' ' + formatNumber(y) + ')">' +
            stopSymbol(theme.ink, true, f / 10.5, false) + '</g>');
        } else {
          var track = "M" + formatNumber(x) + " " + formatNumber(y) + "h" + formatNumber(model.symbolWidth);
          parts.push(trackStroke(track, theme.ink, f * .48, item.type === "elevated", item.type === "unopenedSegment", item.type === "tram"));
        }
        parts.push('<text class="legend-key-label" x="' + formatNumber(x + model.symbolWidth + model.symbolGap) +
          '" y="' + formatNumber(y + f * .34) + '" font-size="' + f + '">' + escapeXml(item.label) + '</text>');
      });
    });
    parts.push('</g>');
    return parts.join("");
  }

  function emptyStateMarkup(theme) {
    return [
      '<g class="editor-only empty-state" transform="translate(0 0)" text-anchor="middle">',
      '<g transform="translate(0 -34)">' + trackStroke("M-43 0H43", theme.accent, 6, false, false, false) +
        stopSymbol(theme.accent, false, 1.2, false) + '</g>',
      '<text class="empty-state-title" x="0" y="1">从放置第一个车站开始</text>',
      '<text class="empty-state-copy" x="0" y="23">选择「车站」工具，单击画布任意位置</text>',
      '</g>'
    ].join("");
  }

  function guidesMarkup() {
    if (!ui.guides) return "";
    var parts = ['<g class="editor-only">'];
    (ui.guides.x || []).forEach(function (x) {
      parts.push('<line class="guide-line" x1="' + formatNumber(x) + '" y1="' + (-WORLD_EXTENT / 2) + '" x2="' + formatNumber(x) + '" y2="' + (WORLD_EXTENT / 2) + '"></line>');
    });
    (ui.guides.y || []).forEach(function (y) {
      parts.push('<line class="guide-line" x1="' + (-WORLD_EXTENT / 2) + '" y1="' + formatNumber(y) + '" x2="' + (WORLD_EXTENT / 2) + '" y2="' + formatNumber(y) + '"></line>');
    });
    parts.push('</g>');
    return parts.join("");
  }

  function transferLinkKindLabel(kind) {
    return kind === "passage" ? "跨站通道换乘" : "虚拟换乘";
  }

  function transferLinksForStation(stationId) {
    return (project.transferLinks || []).filter(function (link) {
      return link.from === stationId || link.to === stationId;
    });
  }

  function transferLinkBetween(firstId, secondId) {
    var a = firstId < secondId ? firstId : secondId;
    var b = firstId < secondId ? secondId : firstId;
    return (project.transferLinks || []).find(function (link) {
      var from = link.from < link.to ? link.from : link.to;
      var to = link.from < link.to ? link.to : link.from;
      return from === a && to === b;
    }) || null;
  }

  function transferLinksMarkup(theme) {
    var links = project.transferLinks || [];
    if (!links.length) return "";
    var parts = ['<g class="transfer-link-layer" pointer-events="none">'];
    links.forEach(function (link) {
      var from = getStation(link.from);
      var to = getStation(link.to);
      if (!from || !to || !stationIsDisplayed(from) || !stationIsDisplayed(to)) return;
      var virtual = link.kind !== "passage";
      var span = ' x1="' + from.x + '" y1="' + from.y + '" x2="' + to.x + '" y2="' + to.y + '" stroke-linecap="round"';
      parts.push('<line' + span + ' stroke="white" stroke-width="' + (virtual ? 3.6 : 6.1) + '"/>');
      parts.push('<line class="transfer-link ' + (virtual ? 'is-virtual' : 'is-passage') + '" data-transfer-link-id="' +
        escapeXml(link.id) + '"' + span + ' stroke="' + theme.ink + '" ' +
        (virtual ? 'stroke-width="1.5" stroke-dasharray=".15 3.05"' : 'stroke-width="4.4"') + '/>');
      if (!virtual) parts.push('<line' + span + ' stroke="white" stroke-width="2.1"/>');
    });
    parts.push('</g>');
    return parts.join("");
  }

  function mapContentMarkup(editor) {
    var theme = getTheme();
    var parts = [];
    if (editor) parts.push('<rect class="map-surface" x="' + (-WORLD_EXTENT / 2) + '" y="' + (-WORLD_EXTENT / 2) + '" width="' + WORLD_EXTENT + '" height="' + WORLD_EXTENT + '"></rect>');
    if (editor && project.showGrid) {
      parts.push('<rect class="map-grid-minor" x="' + (-WORLD_EXTENT / 2) + '" y="' + (-WORLD_EXTENT / 2) + '" width="' + WORLD_EXTENT + '" height="' + WORLD_EXTENT + '" fill="url(#mapGrid)" pointer-events="none"></rect>');
      parts.push('<rect class="map-grid-major" x="' + (-WORLD_EXTENT / 2) + '" y="' + (-WORLD_EXTENT / 2) + '" width="' + WORLD_EXTENT + '" height="' + WORLD_EXTENT + '" fill="url(#mapGridMajor)" pointer-events="none"></rect>');
    }
    var labelLayout = createLabelLayout(project.stations.filter(stationIsDisplayed));
    var contentOffset = projectContentOffset();
    parts.push('<g class="map-content" transform="translate(' + formatNumber(contentOffset.x) + ' ' + formatNumber(contentOffset.y) + ')">');
    parts.push('<g class="line-layer">');
    sortedLinesForRender().forEach(function (line) {
      parts.push(lineMarkup(line, theme, editor));
    });
    parts.push('</g>');
    parts.push(transferLinksMarkup(theme));
    parts.push(lineTagsMarkup(theme, labelLayout));
    parts.push(throughArrowsMarkup(theme));
    parts.push(stationsMarkup(theme, editor, labelLayout));
    parts.push(stationIconsMarkup(theme, editor, labelLayout));
    parts.push(districtBadgesMarkup(theme, editor, labelLayout));
    parts.push(externalRailBadgesMarkup(theme, editor, labelLayout));
    parts.push(mergedIconBadgesMarkup(theme, editor, labelLayout));
    parts.push(virtualNodesMarkup(theme, editor));
    if (project.showTitle) parts.push(titleComponentMarkup());
    if (project.showStats) parts.push(statsComponentMarkup());
    if (project.showRouteLegend) parts.push(routeLegendComponentMarkup(editor));
    if (project.showNotesLegend) {
      var notesMarkup = notesLegendComponentMarkup(theme);
      if (notesMarkup) parts.push(notesMarkup);
    }
    parts.push(textBoxesMarkup(theme, editor));
    if (editor) parts.push(guidesMarkup());
    parts.push('</g>');
    if (editor && project.stations.length === 0) parts.push(emptyStateMarkup(theme));
    return parts.join("");
  }

  function measureVisibleContentBounds() {
    if (!el.mapSvg) return null;
    var content = el.mapSvg.querySelector(".map-content");
    if (!content) return null;
    var nodes = content.querySelectorAll(".line-path, .line-tag, .station-ring-normal, .station-transfer-icon, .station-label, .station-label-passing.is-free, .station-icon-badge-disc, .map-component, .text-box-text, .transfer-link, .district-badge, .external-rail-badge, .merged-icon-badge, .through-arrow");
    var minX = Infinity;
    var minY = Infinity;
    var maxX = -Infinity;
    var maxY = -Infinity;
    var found = false;
    nodes.forEach(function (node) {
      var rect;
      try { rect = node.getBoundingClientRect(); } catch (error) { return; }
      if (!rect || (rect.width === 0 && rect.height === 0)) return;
      var topLeft = clientToWorld(rect.left, rect.top);
      var bottomRight = clientToWorld(rect.right, rect.bottom);
      var offset = projectContentOffset();
      var left = Math.min(topLeft.x, bottomRight.x) + offset.x;
      var right = Math.max(topLeft.x, bottomRight.x) + offset.x;
      var top = Math.min(topLeft.y, bottomRight.y) + offset.y;
      var bottom = Math.max(topLeft.y, bottomRight.y) + offset.y;
      if (!Number.isFinite(left) || !Number.isFinite(top) || !Number.isFinite(right) || !Number.isFinite(bottom)) return;
      minX = Math.min(minX, left);
      minY = Math.min(minY, top);
      maxX = Math.max(maxX, right);
      maxY = Math.max(maxY, bottom);
      found = true;
    });
    if (!found) return null;
    return {
      left: minX,
      top: minY,
      right: maxX,
      bottom: maxY,
      width: maxX - minX,
      height: maxY - minY,
      centerX: (minX + maxX) / 2,
      centerY: (minY + maxY) / 2
    };
  }

  function centerTitleHorizontally() {
    if (!project.showTitle) {
      showToast("标题当前已隐藏，无法居中。", "info", 2000);
      return;
    }
    if (!el.mapSvg) return;
    var content = el.mapSvg.querySelector(".map-content");
    var titleEl = el.mapSvg.querySelector(".map-title-component");
    if (!content || !titleEl) return;
    function localBounds(node) {
      var rect;
      try { rect = node.getBoundingClientRect(); } catch (error) { return null; }
      if (!rect || (rect.width === 0 && rect.height === 0)) return null;
      var topLeft = clientToWorld(rect.left, rect.top);
      var bottomRight = clientToWorld(rect.right, rect.bottom);
      return {
        left: Math.min(topLeft.x, bottomRight.x),
        right: Math.max(topLeft.x, bottomRight.x),
        top: Math.min(topLeft.y, bottomRight.y),
        bottom: Math.max(topLeft.y, bottomRight.y)
      };
    }
    var titleBounds = localBounds(titleEl);
    if (!titleBounds) return;
    var minX = Infinity;
    var maxX = -Infinity;
    var found = false;
    var nodes = content.querySelectorAll(".line-path, .line-tag, .station-ring-normal, .station-transfer-icon, .station-label, .station-label-passing.is-free, .station-icon-badge-disc, .map-component, .text-box-text, .transfer-link, .district-badge, .external-rail-badge, .merged-icon-badge, .through-arrow");
    nodes.forEach(function (node) {
      if (node === titleEl || titleEl.contains(node)) return;
      var bounds = localBounds(node);
      if (!bounds) return;
      minX = Math.min(minX, bounds.left);
      maxX = Math.max(maxX, bounds.right);
      found = true;
    });
    if (!found || !Number.isFinite(minX) || !Number.isFinite(maxX)) {
      showToast("没有其他显示元素可作为居中参照。", "info", 2000);
      return;
    }
    var otherCenterX = (minX + maxX) / 2;
    var titleCenterX = (titleBounds.left + titleBounds.right) / 2;
    var current = componentOffset("titleOffset");
    var nextX = Math.round((current.x + otherCenterX - titleCenterX) * 10) / 10;
    if (Math.abs(nextX - current.x) < 0.001) {
      showToast("标题已经相对于其他显示内容水平居中。", "info", 2000);
      return;
    }
    var before = snapshot();
    project.titleOffset = { x: nextX, y: current.y };
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
    showToast("标题已相对其他显示内容水平居中，纵坐标保持不变。", "success", 2300);
  }

  function centerVisibleContent() {
    var bounds = measureContentBounds();
    if (!bounds) {
      showToast("当前没有可居中的显示内容。", "info");
      return;
    }
    var rect = el.workspace.getBoundingClientRect();
    var nextTx = rect.width / 2 - bounds.centerX * ui.view.scale;
    var nextTy = rect.height / 2 - bounds.centerY * ui.view.scale;
    if (Math.abs(nextTx - ui.view.tx) < 0.01 && Math.abs(nextTy - ui.view.ty) < 0.01) {
      showToast("显示内容已经位于视口中央。", "info");
      return;
    }
    ui.view.tx = nextTx;
    ui.view.ty = nextTy;
    applyView();
    showToast("已把全部显示内容移到视口中央。", "success", 2000);
  }

  function renderMap() {
    if (!el.mapSvg) return;
    var theme = getTheme();
    el.mapSvg.innerHTML = mapDefinitions(theme, true) +
      '<g id="scene">' + mapContentMarkup(true) + '</g>';
    alignAttachedPassingLabels(el.mapSvg);
    alignRightSubtitle(el.mapSvg);
    hydrateThroughArrows(el.mapSvg);
    applyView();
  }

  function computeExportBox(ratioKey) {
    var bounds = measureContentBounds();
    if (!bounds) return null;
    var spec = EXPORT_RATIOS.find(function (item) { return item.key === ratioKey; }) || EXPORT_RATIOS[0];
    // SVG text metrics exclude outlines and stroke widths. Keep outer rings and captions intact.
    var margin = Math.max(8, project.lines.reduce(function (r, line) {
      return line.visible === false ? r : Math.max(r, line.width / 2 + 1.5);
    }, 0));
    var width = bounds.width + margin * 2;
    var height = bounds.height + margin * 2;
    if (spec.key === "3:4") {
      // Keep both dimensions integral in the SVG and the 2× PNG for 3 × 4 map panels.
      var unit = Math.ceil(Math.max(width / 3, height / 4));
      width = 3 * unit;
      height = 4 * unit;
    } else if (spec.ratio) {
      if (width / height > spec.ratio) height = width / spec.ratio;
      else width = height * spec.ratio;
    }
    var x = bounds.centerX - width / 2;
    var y = bounds.centerY - height / 2;
    return {
      key: spec.key,
      label: spec.label,
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100,
      width: Math.max(1, Math.round(width * 100) / 100),
      height: Math.max(1, Math.round(height * 100) / 100),
      contentBounds: bounds
    };
  }

  function prepareExportMarkup(markup) {
    var host = document.createElement("div");
    host.style.cssText = "position:absolute;left:-10000px;top:0;width:0;height:0;overflow:hidden;pointer-events:none;";
    host.innerHTML = markup;
    document.body.appendChild(host);
    var svg = host.querySelector("svg");
    if (svg) {
      alignAttachedPassingLabels(svg);
      alignRightSubtitle(svg);
      hydrateThroughArrows(svg);
    }
    var serialized = svg ? new XMLSerializer().serializeToString(svg) : markup;
    host.remove();
    return '<?xml version="1.0" encoding="UTF-8"?>' + serialized;
  }

  function buildExportSvg(exportBox) {
    var box = exportBox || computeExportBox("1:1");
    if (!box) return "";
    var theme = getTheme();
    var title = escapeXml(displayTitle());
    var width = formatNumber(box.width);
    var height = formatNumber(box.height);
    var markup = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="' + formatNumber(box.x) + ' ' + formatNumber(box.y) + ' ' + width + ' ' + height + '">' +
      '<title>' + title + '</title>' +
      mapDefinitions(theme, false) +
      '<rect x="' + formatNumber(box.x) + '" y="' + formatNumber(box.y) + '" width="' + width + '" height="' + height + '" fill="' + escapeXml(theme.bg) + '"/>' +
      mapContentMarkup(false) +
      '</svg>';
    return prepareExportMarkup(markup);
  }

  function exportPixels(length, scale) {
    return Math.max(1, Math.round(length * scale));
  }

  function exportSizePreview(box, format) {
    var scale = format === "png" ? 2 : 1;
    var width = exportPixels(box.width, scale);
    var height = exportPixels(box.height, scale);
    if (format === "png") return "PNG 2×：" + width + " × " + height + " px";
    return "SVG：" + width + " × " + height + " 单位";
  }

  function requestExport(format) {
    closeMenus();
    var bounds = measureContentBounds();
    if (!bounds) {
      showToast("当前没有可导出的显示内容。", "info", 2200);
      return;
    }
    var defaultKey = EXPORT_RATIOS.some(function (item) { return item.key === ui.exportRatio; }) ? ui.exportRatio : "1:1";
    var options = EXPORT_RATIOS.map(function (item) {
      return '<option value="' + item.key + '"' + (item.key === defaultKey ? ' selected' : '') + '>' + escapeXml(item.label) + '</option>';
    }).join("");
    var formatLabel = format === "svg" ? "SVG 矢量图" : "PNG 高清图";
    var html = '<h2 class="modal-title" id="modalTitle">导出 ' + formatLabel + '</h2>' +
      '<p class="confirm-message">线网会在所选画幅内居中，保留原有比例。</p>' +
      '<div class="field"><label for="exportRatioSelect">画幅比例</label><select class="select-input" id="exportRatioSelect">' + options + '</select></div>' +
      '<div class="export-size-preview" id="exportSizePreview"></div>' +
      '<div class="modal-actions"><button type="button" class="modal-action" id="exportCancel">取消</button><button type="button" class="modal-action is-primary" id="exportConfirm">导出</button></div>';
    openModal(html, { initialFocus: "#exportRatioSelect" });
    var select = byId("exportRatioSelect");
    var preview = byId("exportSizePreview");
    function refresh() {
      var box = computeExportBox(select.value);
      preview.textContent = box ? exportSizePreview(box, format) : "没有可导出的内容";
    }
    select.addEventListener("change", refresh);
    refresh();
    byId("exportCancel").addEventListener("click", function () { closeModal(false); });
    byId("exportConfirm").addEventListener("click", function () {
      var box = computeExportBox(select.value);
      if (!box) { showToast("当前没有可导出的显示内容。", "error", 2200); return; }
      ui.exportRatio = select.value;
      closeModal(false);
      if (format === "svg") exportSvgFile(box);
      else exportPngFile(box);
    });
  }

  /* =========================================================
     UI rendering
     ========================================================= */

  function icon(name, extraClass) {
    return '<svg class="icon ' + (extraClass || "") + '" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }

  function renderLineList() {
    if (!el.lineList) return;
    if (project.lines.length === 0) {
      el.lineList.innerHTML = '<div class="line-empty">暂无线网，点击上方「新建线路」。</div>';
    } else {
      var parts = [];
      var layerOrdered = orderedLinesByLayer().slice().reverse();
      layerOrdered.forEach(function (line, layerIndex) {
        var isActive = line.id === ui.activeLineId;
        var hidden = line.visible === false;
        var code = String(line.code || "").trim() || "—";
        var textColor = lineTagTextColor(line.color);
        var uniformStyle = lineUniformIntervalStyle(line);
        var meta = line.stations.length + " 站 · " + (uniformStyle ? (LINE_STYLES[uniformStyle] || "折线") : "混合走线");
        if (line.type === "tram") meta = LINE_TYPES.tram.label + " · " + meta;
        if (lineVirtualNodes(line).length) meta += " · " + lineVirtualNodes(line).length + " 定位点";
        if (line.loop) meta += " · 环线";
        if (lineHasUnopenedElements(line)) meta += " · 含未开通";
        if (hidden) meta += " · 已隐藏";
        var upDisabled = layerIndex === 0;
        var downDisabled = layerIndex === layerOrdered.length - 1;
        parts.push('<div class="line-row' + (isActive ? ' is-active' : '') + (hidden ? ' is-hidden' : '') + '">');
        parts.push('<button class="line-row-main" aria-pressed="' + isActive + '" title="' + escapeXml(displayLineName(line) + ' · ' + meta) + '" data-action="select-line" data-line-id="' + escapeXml(line.id) + '" aria-label="编辑线路 ' + escapeXml(displayLineName(line)) + '">');
        parts.push('<span class="line-swatch" style="background:' + escapeXml(line.color) + ';color:' + textColor + '">' + escapeXml(truncateText(code, 4)) + '</span>');
        parts.push('<span class="line-name">' + escapeXml(displayLineName(line)) + '</span><span class="stop-count">' + line.stations.length + ' 站</span>');
        parts.push('</button>');
        parts.push('<div class="line-layer-actions" role="group" aria-label="调整线路图层">');
        parts.push('<button type="button" class="line-layer-button" data-action="move-line-layer" data-direction="up" data-line-id="' + escapeXml(line.id) + '" title="上移图层" aria-label="上移线路图层"' + (upDisabled ? ' disabled' : '') + '>' + icon("arrow-up") + '</button>');
        parts.push('<button type="button" class="line-layer-button" data-action="move-line-layer" data-direction="down" data-line-id="' + escapeXml(line.id) + '" title="下移图层" aria-label="下移线路图层"' + (downDisabled ? ' disabled' : '') + '>' + icon("arrow-down") + '</button>');
        parts.push('</div>');
        parts.push('<button class="line-visibility" data-action="toggle-line-visible" data-line-id="' + escapeXml(line.id) + '" title="' + (hidden ? "显示线路" : "隐藏线路") + '" aria-label="' + (hidden ? "显示线路" : "隐藏线路") + '">' + icon(hidden ? "eye-off" : "eye") + '</button>');
        parts.push('</div>');
      });
      el.lineList.innerHTML = parts.join("");
    }
    if (el.lineCountBadge) el.lineCountBadge.textContent = project.lines.length;
  }

  function inspectorHeaderMarkup(title, subtitle, color) {
    var parts = ['<header class="inspector-head"><div class="inspector-heading">'];
    if (color) parts.push('<span class="inspector-swatch" style="background:' + escapeXml(color) + '"></span>');
    parts.push('<h2 class="inspector-title">' + escapeXml(title) + '</h2>');
    if (color) {
      parts.push('<button class="inspector-close" data-action="deselect" aria-label="取消选择" title="返回线网设置">' + icon("x") + '</button>');
    }
    parts.push('</div>');
    if (subtitle) parts.push('<p class="inspector-subtitle">' + escapeXml(subtitle) + '</p>');
    parts.push('</header>');
    return parts.join("");
  }

  function switchRowMarkup(field, checked, title, description, extraAttributes) {
    return '<label class="switch-row">' +
      '<span class="switch-row-copy" title="' + escapeXml(description) + '"><strong>' + escapeXml(title) + '</strong><small>' + escapeXml(description) + '</small></span>' +
      '<span class="switch"><input type="checkbox" data-field="' + escapeXml(field) + '" ' + (checked ? "checked" : "") + ' ' + (extraAttributes || "") + '><span></span></span>' +
      '</label>';
  }

  function inspectorTipMarkup(text, iconName) {
    return '<div class="inspector-tip">' + icon(iconName || "help") + '<span>' + text + '</span></div>';
  }

  function projectRangeMarkup(field, label, value, min, max, step) {
    var id = "setting-" + field;
    var current = clamp(Number(value) || min, min, max);
    var progress = max > min ? Math.round(((current - min) / (max - min)) * 100) : 0;
    return '<div class="range-field" style="margin-top:12px;">' +
      '<div class="range-header"><label for="' + escapeXml(id) + '">' + escapeXml(label) + '</label><span class="range-value" data-range-value="' + escapeXml(field) + '">' + formatNumber(current) + '</span></div>' +
      '<input class="range-input" id="' + escapeXml(id) + '" data-field="' + escapeXml(field) + '" type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + formatNumber(current) + '" style="--range-progress:' + progress + '%" aria-label="' + escapeXml(label) + '">' +
      '</div>';
  }

  function legendOrderMarkup() {
    var order = project.routeLegendOrder;
    if (order.length < 2) return "";
    var parts = ['<div class="legend-order-heading"><span>图例顺序</span><small>拖动或用箭头调整</small></div>',
      '<ol class="sequence-card legend-order" aria-label="线路图例顺序">'];
    order.forEach(function (id, index) {
      var line = getLine(id);
      var code = escapeXml(String(line.code || "").trim() || "–");
      var name = escapeXml(displayLineName(line));
      var hidden = line.visible === false;
      parts.push('<li class="sequence-row legend-order-row' + (hidden ? ' is-hidden' : '') +
        '" data-line-id="' + escapeXml(id) + '">');
      parts.push('<span class="legend-grip" aria-hidden="true"></span>');
      parts.push('<span class="line-swatch" style="background:' + line.color + ';color:' + lineTagTextColor(line.color) +
        '">' + code + '</span><span class="legend-order-name" title="' + name + '">' + name + '</span>');
      if (hidden) parts.push('<span class="legend-hidden" title="已隐藏" aria-label="已隐藏">' + icon("eye-off") + '</span>');
      parts.push('<div class="sequence-actions">');
      [-1, 1].forEach(function (step) {
        var label = (step < 0 ? "上移 " : "下移 ") + code;
        var disabled = index + step < 0 || index + step >= order.length;
        parts.push('<button type="button" class="sequence-button" data-action="move-legend-line" data-step="' + step +
          '" data-line-id="' + escapeXml(id) + '" title="' + label + '" aria-label="' + label +
          '" ' + (disabled ? 'disabled' : '') + '>' + icon(step < 0 ? "arrow-up" : "arrow-down") + '</button>');
      });
      parts.push('</div></li>');
    });
    parts.push('</ol>');
    return parts.join("");
  }

  function railStyleMarkup(station) {
    var selected = station ? station.railIconStyle : project.railIconStyle;
    var scope = station ? "station" : "project";
    var styles = Object.keys(RAIL_GLYPHS);
    if (station) styles.unshift(null);
    var buttons = styles.map(function (style) {
      var active = selected === style;
      var preview = style ? '<svg width="18" height="18" viewBox="-10 -10 20 20" aria-hidden="true">' +
        pictogram("rail", 0, 0, 16, false, style) + '</svg>' : "";
      return '<button type="button" data-action="set-rail-style" data-scope="' + scope +
        '" data-value="' + (style || "") + '" class="' + (active ? "is-active" : "") +
        '" aria-pressed="' + active + '">' + preview + (style ? RAIL_GLYPHS[style].name : "跟随线网") + '</button>';
    });
    return '<div class="rail-style-row"><span class="field-label">火车站图标</span>' +
      '<div class="segmented rail-style-picker" role="group" aria-label="' + (station ? "本站" : "线网") +
      '火车站图标">' + buttons.join("") + '</div></div>';
  }

  function projectInspectorMarkup() {
    var parts = [];
    parts.push('<div class="inspector-shell project-settings">');
    parts.push(inspectorHeaderMarkup("线网设置"));
    parts.push('<div class="inspector-scroll">');
    parts.push('<div class="project-stats">');
    parts.push('<span><strong>' + project.lines.length + '</strong>线路</span>');
    parts.push('<span><strong>' + project.stations.length + '</strong>车站</span>');
    parts.push('<span><strong>' + countInterchanges() + '</strong>换乘站</span>');
    parts.push('</div>');
    parts.push('<section class="inspector-section project-fields">');
    parts.push('<div class="field"><label for="projectTitleInput">线网名称</label><input class="text-input" id="projectTitleInput" data-field="project-title" type="text" maxlength="80" value="' + escapeXml(project.title) + '" placeholder="未命名线网" autocomplete="off"></div>');
    parts.push('<div class="field" style="margin-bottom:0;"><label for="projectSubtitleInput">副标题</label><input class="text-input" id="projectSubtitleInput" data-field="project-subtitle" type="text" maxlength="140" value="' + escapeXml(project.subtitle) + '" placeholder="QIULU RAILWAY · NETWORK DIAGRAM 3.0" autocomplete="off"></div>');
    parts.push('</section>');

    parts.push('<section class="inspector-section project-paper">');
    parts.push('<div class="section-label"><span>图纸底色</span></div>');
    parts.push('<div class="theme-grid">');
    Object.keys(THEMES).forEach(function (key) {
      var item = THEMES[key];
      parts.push('<button type="button" class="theme-option' + (project.theme === key ? ' is-active' : '') + '" data-action="set-theme" data-theme="' + key + '" aria-pressed="' + (project.theme === key) + '">');
      parts.push('<span class="paper-sample" style="background:' + item.bg + '"></span>');
      parts.push('<span class="theme-name">' + escapeXml(item.name) + '</span>');
      parts.push('</button>');
    });
    parts.push('</div>');
    parts.push(railStyleMarkup());
    parts.push('</section>');

    parts.push('<section class="inspector-section project-toggles">');
    parts.push('<div class="section-label"><span>显示设置</span></div>');
    parts.push(switchRowMarkup("project-bilingual", project.bilingual, "双语站名", "在中文站名下方显示英文名"));
    parts.push(switchRowMarkup("project-title-visible", project.showTitle, "标题", "显示线网名称与副标题"));
    parts.push(switchRowMarkup("project-stats-visible", project.showStats, "统计", "线路、车站与换乘站数"));
    parts.push('<div class="legend-switch">');
    parts.push(switchRowMarkup("project-route-legend-visible", project.showRouteLegend, "线路图例", "按线路色显示编号"));
    if (project.routeLegendOrder.length > 1) {
      parts.push('<button type="button" class="field-auto-button" data-action="open-legend-order" aria-label="调整线路图例顺序">排序' +
        icon("chevron-right") + '</button>');
    }
    parts.push('</div>');
    parts.push(switchRowMarkup("project-notes-legend-visible", project.showNotesLegend, "注释图例", "高架、未开通和特殊图标"));
    parts.push(switchRowMarkup("project-grid-visible", project.showGrid, "画布网格", "仅编辑时显示，不参与导出"));
    parts.push(switchRowMarkup("project-snap", project.snap, "吸附对齐", "移动车站时吸附网格与其他站点"));
    parts.push('</section>');

    var titleFontSize = projectSettingNumber("titleFontSize", 48, 24, 84);
    var subtitleFontSize = projectSettingNumber("subtitleFontSize", 10.5, 7, 28);
    var subtitleAlign = projectSettingChoice("subtitleAlign", "left", ["left", "center", "right"]);
    var statsFontSize = projectSettingNumber("statsFontSize", 20, 10, 40);
    var statsLayout = projectSettingChoice("statsLayout", "horizontal", ["horizontal", "vertical"]);
    var visibleLines = visibleRouteLines();
    var routeLegendFontSize = projectSettingNumber("routeLegendFontSize", 11, 7, 22);
    var routeMaxColumns = Math.max(1, visibleLines.length);
    var routeLegendColumns = clamp(Math.round(projectSettingNumber("routeLegendColumns", 2, 1, MAX_LINES)), 1, routeMaxColumns);
    var noteItems = noteLegendItems();
    var noteLegendFontSize = projectSettingNumber("noteLegendFontSize", 10, 7, 22);
    var noteMaxColumns = Math.max(1, noteItems.length);
    var noteLegendColumns = clamp(Math.round(projectSettingNumber("noteLegendColumns", 2, 1, MAX_STATIONS)), 1, noteMaxColumns);

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>标题与统计</span></div>');
    parts.push(projectRangeMarkup("project-title-font-size", "标题字号", titleFontSize, 24, 84, 1));
    parts.push(projectRangeMarkup("project-subtitle-font-size", "副标题字号", subtitleFontSize, 7, 28, 0.5));
    parts.push('<div class="field-label-row" style="margin-top:12px;"><label>副标题对齐</label></div>');
    parts.push('<div class="segmented" role="group" aria-label="副标题对齐">');
    [["left", "靠左"], ["center", "居中"], ["right", "靠右"]].forEach(function (option) {
      parts.push('<button type="button" data-action="set-subtitle-align" data-value="' + option[0] + '" class="' + (subtitleAlign === option[0] ? "is-active" : "") + '">' + option[1] + '</button>');
    });
    parts.push('</div>');
    parts.push(projectRangeMarkup("project-stats-font-size", "统计字号", statsFontSize, 10, 40, 1));
    parts.push('<div class="field-label-row" style="margin-top:12px;"><label>统计布局</label></div>');
    parts.push('<div class="segmented" role="group" aria-label="统计布局">');
    [["horizontal", "横排"], ["vertical", "纵排"]].forEach(function (option) {
      parts.push('<button type="button" data-action="set-stats-layout" data-value="' + option[0] + '" class="' + (statsLayout === option[0] ? "is-active" : "") + '">' + option[1] + '</button>');
    });
    parts.push('</div>');
    parts.push('</section>');

    parts.push('<section class="inspector-section legend-settings" aria-label="线路图例设置">');
    parts.push('<div class="section-label" tabindex="-1"><span>线路图例</span></div>');
    parts.push(projectRangeMarkup("project-route-font-size", "线路图例字号", routeLegendFontSize, 7, 22, 0.5));
    parts.push(projectRangeMarkup("project-route-columns", "线路图例列数", routeLegendColumns, 1, routeMaxColumns, 1));
    parts.push(legendOrderMarkup());
    parts.push('</section>');

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>注释图例</span></div>');
    parts.push(projectRangeMarkup("project-note-font-size", "注释图例字号", noteLegendFontSize, 7, 22, 0.5));
    parts.push(projectRangeMarkup("project-note-columns", "注释图例列数", noteLegendColumns, 1, noteMaxColumns, 1));
    parts.push('</section>');

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>版面组件</span></div>');
    [["标题", "reset-title-position"], ["统计", "reset-stats-position"], ["线路图例", "reset-route-legend-position"], ["注释图例", "reset-notes-legend-position"]].forEach(function (item) {
      var buttons = '<div class="component-button-group">';
      if (item[0] === "标题") {
        buttons += '<button type="button" class="field-auto-button" data-action="center-title" title="让标题相对其他显示元素水平居中，纵坐标不变">水平居中</button>';
      }
      buttons += '<button type="button" class="field-auto-button" data-action="' + item[1] + '" title="将' + item[0] + '移回默认位置">复位</button></div>';
      parts.push('<div class="field-label-row"><label>' + item[0] + '</label>' + buttons + '</div>');
    });
    parts.push('<p class="field-hint" style="margin-top:7px;">在画布上直接拖动四个组件；自动避让的站名、编号和图标会同步更新。</p>');
    parts.push('</section>');

    var hiddenStations = project.stations.filter(function (station) { return station.visible === false; });
    if (hiddenStations.length) {
      parts.push('<section class="inspector-section">');
      parts.push('<div class="section-label"><span>隐藏的车站</span><small>' + pad2(hiddenStations.length) + ' 座</small></div>');
      parts.push('<div class="hidden-station-list">');
      hiddenStations.forEach(function (station) {
        parts.push('<div class="hidden-station-row">');
        parts.push('<span class="hidden-station-name" title="' + escapeXml(displayStationName(station)) + '">' + escapeXml(displayStationName(station)) + '</span>');
        parts.push('<button type="button" class="mini-action hidden-station-show" data-action="toggle-station-visible" data-station-id="' + escapeXml(station.id) + '">' + icon("eye") + '显示</button>');
        parts.push('</div>');
      });
      parts.push('</div>');
      parts.push('</section>');
    }

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>画布规格</span></div>');
    parts.push('<div class="spec-line"><span>画布坐标</span><strong>无限 · (0,0) 居中</strong></div>');
    parts.push('<div class="spec-line"><span>版本</span><strong>' + APP_VERSION + '</strong></div>');
    parts.push('<div class="spec-line"><span>图片导出</span><strong>PNG 2× / SVG</strong></div>');
    parts.push('<div class="spec-line"><span>本地存储</span><strong>自动保存</strong></div>');
    parts.push('</section>');

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>工程</span></div>');
    parts.push('<div class="project-actions">');
    parts.push('<button type="button" class="action-button" data-action="import-json">' + icon("upload") + '导入工程文件</button>');
    parts.push('<button type="button" class="action-button" data-action="save-json">' + icon("save") + '保存工程 JSON</button>');
    parts.push('<button type="button" class="action-button" data-action="load-sample">' + icon("train") + '重新载入示例线网</button>');
    parts.push('</div>');
    parts.push('</section>');

    parts.push(inspectorTipMarkup("选择「车站」工具可添加站点。双击站名可重命名。"));
    parts.push('</div></div>');
    return parts.join("");
  }

  function lineIntervalStyleMarkup(line) {
    var intervals = lineNodeIntervals(line);
    if (!intervals.length) return "";
    var virtuals = lineVirtualNodes(line);
    var parts = [];
    function nodeLabel(node) {
      if (node.station) {
        var station = getStation(node.id);
        return station ? displayStationName(station) : "车站";
      }
      var virtualIndex = virtuals.findIndex(function (virtual) { return virtual.id === node.id; });
      return "定位点 " + (virtualIndex >= 0 ? virtualIndex + 1 : "?");
    }
    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>区间走线</span><small>' + pad2(intervals.length) + ' 段</small></div>');
    parts.push('<p class="field-hint">每个区间可独立选择走线方式；虚拟节点两侧也会拆成独立区间。更改整条线路会重置所有区间。</p>');
    parts.push('<div class="interval-style-list">');
    intervals.forEach(function (interval, index) {
      var style = lineIntervalStyle(line, interval);
      var fromLabel = nodeLabel(interval.from);
      var toLabel = nodeLabel(interval.to);
      var title = fromLabel + " — " + toLabel;
      parts.push('<div class="interval-style-row">');
      parts.push('<span class="interval-style-index">' + pad2(index + 1) + '</span>');
      parts.push('<div class="interval-style-main">');
      parts.push('<div class="interval-style-name" title="' + escapeXml(title) + '">' + stationPairMarkup(fromLabel, toLabel) + (interval.closing ? '<em>闭合</em>' : '') + '</div>');
      if (!interval.from.station || !interval.to.station) parts.push('<div class="interval-style-key">含虚拟节点</div>');
      parts.push('</div>');
      parts.push('<select class="select-input interval-style-select" data-from-key="' + escapeXml(lineNodeKey(interval.from)) + '" data-to-key="' + escapeXml(lineNodeKey(interval.to)) + '" aria-label="' + escapeXml(title + " 走线方式") + '">');
      Object.keys(LINE_STYLES).forEach(function (key) {
        parts.push('<option value="' + key + '"' + (style === key ? ' selected' : '') + '>' + escapeXml(LINE_STYLES[key]) + '</option>');
      });
      parts.push('</select>');
      parts.push('</div>');
    });
    parts.push('</div>');
    parts.push('</section>');
    return parts.join("");
  }

  function stationPairMarkup(from, to) {
    return '<span class="pair-end">' + escapeXml(from) + '</span><i>—</i><wbr><span class="pair-end">' + escapeXml(to) + '</span>';
  }

  function lineSegmentStatusMarkup(line, refs) {
    if (refs.length < 2) return "";
    var pairs = lineIntervalPairs(line);
    if (!pairs.length) return "";
    var parts = [];
    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>区间状态</span><small>' + pad2(pairs.length) + ' 段</small></div>');
    parts.push('<p class="field-hint segment-status-hint">高架区间带两道白边，未开通区间用浅色虚线。两种标记可以叠加。</p>');
    parts.push('<div class="segment-status-list">');
    pairs.forEach(function (pair, index) {
      var status = segmentStatusFor(line, pair.from.id, pair.to.id);
      var title = displayStationName(pair.from) + " — " + displayStationName(pair.to);
      parts.push('<div class="segment-status-row">');
      parts.push('<div class="segment-status-main" title="' + escapeXml(title) + '">');
      parts.push('<span class="segment-status-index">' + pad2(index + 1) + '</span>');
      parts.push('<span class="segment-status-name">' + stationPairMarkup(displayStationName(pair.from), displayStationName(pair.to)) + '</span>');
      parts.push('</div>');
      parts.push('<div class="segment-status-actions">');
      parts.push('<button type="button" class="segment-flag' + (status.elevated ? ' is-active' : '') + '" data-action="toggle-segment-status" data-flag="elevated" data-from="' + escapeXml(pair.from.id) + '" data-to="' + escapeXml(pair.to.id) + '" aria-pressed="' + status.elevated + '">高架</button>');
      parts.push('<button type="button" class="segment-flag is-unopened-flag' + (status.unopened ? ' is-active' : '') + '" data-action="toggle-segment-status" data-flag="unopened" data-from="' + escapeXml(pair.from.id) + '" data-to="' + escapeXml(pair.to.id) + '" aria-pressed="' + status.unopened + '">未开通</button>');
      parts.push('</div>');
      parts.push('</div>');
    });
    parts.push('</div>');
    parts.push('</section>');
    return parts.join("");
  }

  function lineTypeOptionsMarkup(selectedType) {
    return Object.keys(LINE_TYPES).map(function (type) {
      return '<option value="' + type + '"' + (type === selectedType ? ' selected' : '') + '>' + LINE_TYPES[type].label + '</option>';
    }).join("");
  }

  function lineInspectorMarkup(line) {
    var refs = line.stations.map(getStation).filter(Boolean);
    var virtuals = lineVirtualNodes(line);
    var widthPercent = lineWidthPercent(line);
    var parts = [];
    parts.push('<div class="inspector-shell">');
    var uniformIntervalStyle = lineUniformIntervalStyle(line);
    var intervalStyleLabel = uniformIntervalStyle ? LINE_STYLES[uniformIntervalStyle] : "混合走线";
    parts.push(inspectorHeaderMarkup(displayLineName(line), refs.length + " 座车站" + (virtuals.length ? " · " + virtuals.length + " 定位点" : "") + " · " + (line.visible === false ? "已隐藏" : intervalStyleLabel) + (line.loop ? " · 环线" : "") + (lineHasUnopenedElements(line) ? " · 含未开通" : ""), line.color));
    parts.push('<div class="inspector-scroll">');

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>线路信息</span></div>');
    parts.push('<div class="field-row">');
    parts.push('<div class="field"><label for="lineCodeInput">线路编号</label><input class="text-input is-mono" id="lineCodeInput" data-field="line-code" type="text" maxlength="8" value="' + escapeXml(line.code) + '" placeholder="1" autocomplete="off"></div>');
    parts.push('<div class="field"><label for="lineNameInput">线路名称</label><input class="text-input" id="lineNameInput" data-field="line-name" type="text" maxlength="40" value="' + escapeXml(line.name) + '" placeholder="1号线" autocomplete="off"></div>');
    parts.push('</div>');
    parts.push('<div class="field" style="margin-top:14px;"><label for="lineTypeInput">线路类型</label><select class="select-input" id="lineTypeInput" data-field="line-type">' + lineTypeOptionsMarkup(line.type) + '</select><p class="field-hint">切换类型会套用默认线宽。</p></div>');
    parts.push('<div class="field" style="margin-top:14px;"><label for="lineTagCountInput">线路编号数量</label><input class="text-input is-mono" id="lineTagCountInput" data-field="line-tag-count" type="number" min="0" max="' + MAX_LINE_TAGS + '" step="1" value="' + lineTagCount(line) + '"></div>');
    parts.push('<p class="field-hint" style="margin-top:5px;">最多 ' + MAX_LINE_TAGS + ' 个，设为 0 时隐藏。</p>');
    parts.push('<div class="field-label-row" style="margin-top:14px;"><label>线路编号位置</label><button type="button" class="field-auto-button" data-action="auto-line-tags" title="恢复全部编号的自动避让">自动避让</button></div>');
    parts.push('<p class="field-hint" style="margin-top:5px;">拖动编号可单独定位。自动避让会重排全部编号。</p>');
    parts.push('</section>');

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>线路颜色</span></div>');
    parts.push('<p class="field-hint" style="margin-bottom:9px;">西安地铁线网标准色，虚线为未开通线路。</p>');
    parts.push('<div class="color-row">');
    LINE_COLOR_PRESETS.forEach(function (preset) {
      var isSelected = line.color.toUpperCase() === preset.color.toUpperCase();
      var label = preset.name + (preset.planned ? "（规划）" : "") + " · " + preset.color;
      parts.push('<button type="button" class="color-chip' + (isSelected ? ' is-selected' : '') + (preset.planned ? ' is-planned' : '') + '" style="background:' + preset.color + ';color:' + lineTagTextColor(preset.color) + '" data-action="set-line-color" data-color="' + preset.color + '" title="' + escapeXml(label) + '" aria-label="使用西安地铁' + escapeXml(label) + '" aria-pressed="' + isSelected + '">' + escapeXml(preset.line) + '</button>');
    });
    parts.push('<label class="color-custom" title="自定义颜色">');
    parts.push('<input type="color" data-field="line-color" value="' + escapeXml(line.color) + '" aria-label="自定义线路颜色">');
    parts.push('<span>自定义</span>');
    parts.push('</label>');
    parts.push('</div>');
    parts.push(colorHexRowMarkup(line.color, "line-color-hex", "", null));
    parts.push('<p class="field-hint" style="margin-top:6px;">支持 #RGB 或 #RRGGBB。</p>');
    parts.push('</section>');

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>走线方式</span></div>');
    parts.push('<div class="segmented style-segmented" role="group" aria-label="整条线路走线方式">');
    Object.keys(LINE_STYLES).forEach(function (style) {
      parts.push('<button type="button" data-action="set-path-style" data-value="' + style + '" class="' + (uniformIntervalStyle === style ? "is-active" : "") + '">' + escapeXml(LINE_STYLES[style]) + '</button>');
    });
    parts.push('</div>');
    parts.push('<div class="range-field" style="margin-top:13px;">');
    parts.push('<div class="range-header"><label for="lineWidthInput">线路粗细</label><span class="range-value" id="lineWidthValue">' + line.width + '</span></div>');
    parts.push('<input class="range-input" id="lineWidthInput" data-field="line-width" type="range" min="' + LINE_MIN_WIDTH + '" max="' + LINE_TYPES[line.type].maxWidth + '" step="1" value="' + line.width + '" style="--range-progress:' + widthPercent + '%" aria-label="线路粗细">');
    parts.push('</div>');
    var hintStyle = uniformIntervalStyle;
    if (!hintStyle) {
      parts.push('<p class="field-hint" style="margin-top:8px;">当前线路为混合走线：每个区间按自己的类型生成，相邻兼容区间会自动平滑衔接。</p>');
    } else if (isDiagonal90Style(hintStyle)) {
      parts.push('<p class="field-hint" style="margin-top:8px;">线段沿 45° 和 135° 方向直角转弯。</p>');
    } else if (hintStyle !== "curved" && hintStyle !== "straight" &&
      (routeFamily(hintStyle) === "orthogonal" || routeFamily(hintStyle) === "rounded")) {
      parts.push('<p class="field-hint" style="margin-top:8px;">优先直穿站台，需要时在相邻区段内转折两次。</p>');
      if (hintStyle === "roundedFlip" || hintStyle === "orthogonalFlip") {
        parts.push('<p class="field-hint" style="margin-top:5px;">翻转后从另一侧转弯。</p>');
      }
    }
    var loopEligible = refs.length >= 3 || line.loop === true;
    var loopHint = refs.length >= 3
      ? "首末相连，闭合区间套用当前走线方式，并隐藏终点编号"
      : (line.loop === true ? "环线首末相接；恢复至少 3 座车站后可再次启用" : "至少需要 3 座车站才能形成环线");
    parts.push('<div style="margin-top:12px;">' + switchRowMarkup("line-loop", line.loop === true, "闭合环线", loopHint, loopEligible ? "" : "disabled") + '</div>');
    parts.push('</section>');

    parts.push(lineIntervalStyleMarkup(line));
    parts.push(lineSegmentStatusMarkup(line, refs));

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>车站顺序</span><small>' + pad2(refs.length) + ' 站</small></div>');
    parts.push('<div class="sequence-card">');
    if (!refs.length) {
      parts.push('<div class="sequence-empty">这条线路还没有车站。<br>点击下方按钮，把车站接入线路。</div>');
    } else {
      refs.forEach(function (station, index) {
        var stationHidden = station.visible === false;
        parts.push('<div class="sequence-row' + (stationHidden ? ' is-hidden' : '') + '">');
        parts.push('<span class="sequence-index">' + pad2(index + 1) + '</span>');
        if (station.unopened) {
          parts.push('<span class="sequence-dot is-unopened" style="border-color:' + escapeXml(line.color) + '"></span>');
        } else {
          parts.push('<span class="sequence-dot" style="background:' + escapeXml(line.color) + '"></span>');
        }
        parts.push('<button type="button" class="sequence-name" data-action="select-station" data-station-id="' + escapeXml(station.id) + '" title="编辑「' + escapeXml(displayStationName(station)) + '」">' + escapeXml(displayStationName(station)) + '</button>');
        parts.push('<span class="sequence-actions">');
        parts.push('<button type="button" class="sequence-button" data-action="toggle-station-visible" data-station-id="' + escapeXml(station.id) + '" title="' + (stationHidden ? "显示车站" : "隐藏车站") + '" aria-label="' + (stationHidden ? "显示车站" : "隐藏车站") + '">' + icon(stationHidden ? "eye-off" : "eye") + '</button>');
        parts.push('<button type="button" class="sequence-button" data-action="move-station-up" data-station-id="' + escapeXml(station.id) + '" title="上移" aria-label="上移车站"' + (index === 0 ? " disabled" : "") + '>' + icon("arrow-up") + '</button>');
        parts.push('<button type="button" class="sequence-button" data-action="move-station-down" data-station-id="' + escapeXml(station.id) + '" title="下移" aria-label="下移车站"' + (index === refs.length - 1 ? " disabled" : "") + '>' + icon("arrow-down") + '</button>');
        parts.push('<button type="button" class="sequence-button is-danger" data-action="remove-station-from-line" data-station-id="' + escapeXml(station.id) + '" title="从线路移除" aria-label="从线路移除">' + icon("x") + '</button>');
        parts.push('</span>');
        parts.push('</div>');
      });
    }
    parts.push('</div>');
    parts.push('<div class="sequence-add-row">');
    parts.push('<button type="button" class="mini-action" data-action="draw-line-stations">' + icon("plus") + '放置新站</button>');
    parts.push('<button type="button" class="mini-action" data-action="link-line-stations">' + icon("link") + '接入已有站</button>');
    parts.push('</div>');
    if (virtuals.length) {
      parts.push('<p class="field-hint" style="margin-top:7px;">含 <strong>' + virtuals.length + '</strong> 个虚拟定位点，仅用于调整走线，不计入站点数量，导出时隐藏。</p>');
    } else {
      parts.push('<p class="field-hint" style="margin-top:7px;">使用「虚拟节点」工具点击线路，可加入不显示的定位点。</p>');
    }
    parts.push('<div style="margin-top:6px;"><button type="button" class="mini-action" style="width:100%;" data-action="reverse-line">' + icon("swap") + '反转线路方向</button></div>');
    parts.push('</section>');

    parts.push(lineThroughServiceMarkup(line));

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>显示</span></div>');
    parts.push(switchRowMarkup("line-visible", line.visible !== false, "在画布中显示", "隐藏后不会出现在导出的图纸中"));
    parts.push('</section>');

    parts.push('<section class="inspector-section">');
    parts.push('<button type="button" class="action-button is-danger" data-action="delete-line">' + icon("trash") + '删除这条线路</button>');
    parts.push(inspectorTipMarkup("拖动画布上的车站可重新走线。接入普通铁路的车站，换乘判定只计普通铁路。", "target"));
    parts.push('</section>');

    parts.push('</div></div>');
    return parts.join("");
  }

  function directionLabelText(direction) {
    var labels = {
      auto: "自动",
      free: "自由位置",
      n: "上方",
      ne: "右上",
      e: "右侧",
      se: "右下",
      s: "下方",
      sw: "左下",
      w: "左侧",
      nw: "左上"
    };
    return labels[direction] || "自动";
  }

  function directionArrow(direction) {
    var arrows = {
      nw: "↖",
      n: "↑",
      ne: "↗",
      w: "←",
      auto: "自动",
      free: "✥",
      e: "→",
      sw: "↙",
      s: "↓",
      se: "↘"
    };
    return arrows[direction] || "·";
  }

  function lineThroughServiceMarkup(line) {
    if (!line || !Array.isArray(line.stations) || line.stations.length < 2) return "";
    if (line.loop) {
      return '<section class="inspector-section"><div class="section-label"><span>贯通运行</span></div><div class="inspector-empty-note">环线没有起终点，不需要设置贯通运行。</div></section>';
    }
    var current = line.throughService && typeof line.throughService === "object" ? line.throughService : {};
    var parts = [];
    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>贯通运行</span></div>');
    parts.push('<p class="field-hint" style="margin-bottom:10px;">每个贯通站会显示一对方向相反的箭头：目标线路区间上使用本线颜色，本线区间上使用目标线路颜色，两支较窄的箭头都从贯通节点出发，沿对应线路的实际折线或曲线向外延伸一段长度；整支箭头是单个闭合填充形状。区间兼容时，当前线路端点区间会整段重新路由：入口方向与目标线路方向相反，出口方向保持原区间走向，并从该区间样式的允许候选中选择路线；折线 90° 可以使用双折线。两个贯通区间在节点保持反向。不会拆分区间或新增站点，目标线路保持原样。不兼容时保持原走线。</p>');
    ["start", "end"].forEach(function (endpoint) {
      var station = lineEndpointStation(line, endpoint);
      if (!station) return;
      var otherLines = project.lines.filter(function (target) {
        return target.id !== line.id && target.stations.indexOf(station.id) !== -1;
      });
      var options = [];
      otherLines.forEach(function (target) {
        var directions = availableThroughDirections(target, station.id);
        if (!directions.length) return;
        options.push('<optgroup label="' + escapeXml(displayLineName(target)) + '">');
        directions.forEach(function (direction) {
          var value = target.id + "|" + direction;
          var selected = current[endpoint] && current[endpoint].lineId === target.id && current[endpoint].direction === direction;
          options.push('<option value="' + escapeXml(value) + '"' + (selected ? " selected" : "") + '>' + escapeXml(displayLineName(target) + " · " + throughDirectionLabel(target, direction)) + '</option>');
        });
        options.push('</optgroup>');
      });
      parts.push('<div class="field"><label>' + (endpoint === "start" ? "起点" : "终点") + ' · ' + escapeXml(displayStationName(station)) + '</label>');
      if (options.length) {
        parts.push('<select class="select-input" data-field="line-through-' + endpoint + '" aria-label="' + (endpoint === "start" ? "起点" : "终点") + '贯通线路与方向"><option value="">不贯通</option>' + options.join("") + '</select>');
      } else {
        parts.push('<div class="inspector-empty-note">该站暂无可选的域内贯通方向。</div>');
      }
      parts.push('</div>');
    });
    parts.push('</section>');
    return parts.join("");
  }

  function stationInspectorSubtitle(station, refs) {
    var service = stationService(station, refs);
    var lineCount = service.transferLineCount;
    var primaryLine = service.transferLines[0] || refs[0];
    var status = lineCount > 1 ? "换乘站 · 连接 " + lineCount + " 条线路" : (primaryLine ? displayLineName(primaryLine) : "尚未接入线路");
    var iconNames = stationIconNames(station);
    return (station.visible === false ? "已隐藏 · " : "") + (station.unopened ? "未开通 · " : "") + (iconNames.length ? iconNames.join("、") + " · " : "") + status;
  }

  function stationInspectorMarkup(station) {
    var refs = linesForStation(station.id);
    var activeDirection = station.label || "auto";
    var firstColor = refs[0] ? refs[0].color : getTheme().faint;
    var parts = [];
    parts.push('<div class="inspector-shell">');
    parts.push(inspectorHeaderMarkup(displayStationName(station), stationInspectorSubtitle(station, refs), firstColor));
    parts.push('<div class="inspector-scroll">');

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>车站名称</span></div>');
    parts.push('<div class="field"><label for="stationNameInput">中文名称</label><input class="text-input" id="stationNameInput" data-field="station-name" type="text" maxlength="48" value="' + escapeXml(station.name) + '" placeholder="未命名车站" autocomplete="off"><p class="field-hint">留空则不显示站名。</p></div>');
    parts.push('<div class="field" style="margin-bottom:0;"><div class="field-label-row"><label for="stationEnInput">英文名称 / 副标题</label><button type="button" class="field-auto-button" data-action="auto-translate-station" title="根据中文站名生成英文名">' + icon("globe") + '<span>自动翻译</span></button></div><input class="text-input is-mono" id="stationEnInput" data-field="station-en" type="text" maxlength="72" value="' + escapeXml(station.en) + '" placeholder="STATION NAME" autocomplete="off"></div>');
    parts.push('</section>');

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>行政区</span></div>');
    parts.push('<div class="field"><label for="stationDistrictInput">行政区名称</label><input class="text-input" id="stationDistrictInput" data-field="station-district" type="text" maxlength="32" value="' + escapeXml(station.district || "") + '" placeholder="如：雁塔区" autocomplete="off"></div>');
    parts.push('<p class="field-hint" style="margin-top:7px;">留空时隐藏。可在图上拖动标签。</p>');
    parts.push('<div class="field-label-row" style="margin-top:12px;"><label>行政区标签位置</label><button type="button" class="field-auto-button" data-action="auto-station-district" title="恢复行政区标签的自动避让">自动避让</button></div>');
    parts.push('</section>');

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>显示</span></div>');
    parts.push(switchRowMarkup("station-visible", station.visible !== false, "在画布中显示", "隐藏后站点标记与站名不会出现在编辑画布或导出图纸中"));
    parts.push('<p class="field-hint" style="margin-top:7px;">隐藏的站点仍保留在线路站序和项目概览中，可随时恢复显示。</p>');
    parts.push('</section>');

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>运营状态</span></div>');
    parts.push(switchRowMarkup("station-unopened", station.unopened === true, "未开通车站", "灰色站心与浅色站名表示尚未开放的车站"));
    parts.push(switchRowMarkup("station-passing", station.passing === true, STATION_PASSING_LABEL, "默认显示在站名右侧，使用选择工具可单独拖动"));
    if (station.passing === true && station.passingOffset) {
      parts.push('<button type="button" class="mini-action" data-action="reset-station-passing" style="margin-top:8px;">将越行站标识移回站名旁</button>');
    }
    parts.push('</section>');

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>特殊图标</span></div>');
    var activeIcons = stationIcons(station);
    var normalType = { name: "普通" };
    STATION_ICON_GROUPS.forEach(function (group, groupIndex) {
      parts.push('<div class="station-type-group-label' + (groupIndex > 0 ? ' is-minecraft' : '') + '"><span>' + escapeXml(group.name) + '</span></div>');
      parts.push('<div class="station-type-grid" role="group" aria-label="' + escapeXml(group.name) + '">');
      group.keys.forEach(function (key) {
        var typeInfo = key ? STATION_ICON_TYPES[key] : normalType;
        if (!typeInfo) return;
        var isActive = key ? activeIcons.indexOf(key) !== -1 : activeIcons.length === 0;
        var example = key ? pictogram(key, 0, 0, 16, false, effectiveRailStyle(station)) :
          '<path d="M-12 0H12" stroke="' + escapeXml(firstColor) + '" stroke-width="7"/>' + stopSymbol(firstColor, false, 1, false);
        var sample = '<svg width="22" height="22" viewBox="-11 -11 22 22" aria-hidden="true">' + example + '</svg>';
        parts.push('<button type="button" class="station-type-button' + (isActive ? ' is-active' : '') + '" data-action="set-station-icon" data-value="' + key + '" aria-pressed="' + isActive + '" title="' + escapeXml(key ? "添加或移除" + typeInfo.name : "清除所有特殊图标") + '"><span class="type-icon">' + sample + '</span><span>' + escapeXml(typeInfo.name) + '</span></button>');
      });
      parts.push('</div>');
    });
    if (stationHasRail(station)) parts.push(railStyleMarkup(station));
    var movableIcons = activeIcons.filter(function (iconKey) { return iconKey !== "rail"; });
    var iconMerge = station.iconMerge || "separate";
    if (activeIcons.length >= 2) {
      parts.push('<div class="field-label-row" style="margin-top:12px;"><label>图标合并</label></div>');
      parts.push('<div class="segmented" role="group" aria-label="特殊图标合并方式">');
      [['separate', '独立'], ['horizontal', '横向'], ['vertical', '纵向']].forEach(function (item) {
        parts.push('<button type="button" data-action="set-icon-merge" data-value="' + item[0] + '" class="' + (iconMerge === item[0] ? "is-active" : "") + '" aria-pressed="' + (iconMerge === item[0]) + '">' + item[1] + '</button>');
      });
      parts.push('</div>');
      parts.push('<p class="field-hint" style="margin-top:6px;">横向或纵向排列后，可拖动整组图标。</p>');
    }
    if (movableIcons.length || stationHasMergedIcons(station)) {
      parts.push('<div class="field-label-row" style="margin-top:12px;"><label>图标位置</label><button type="button" class="field-auto-button" data-action="auto-station-icons" title="恢复特殊图标自动避让">自动避让</button></div>');
    }
    parts.push('<p class="field-hint" style="margin-top:8px;">图标可多选、合并或单独拖动。域外铁路编号显示在火车站图标旁。</p>');
    parts.push('</section>');

    var externalRailways = stationExternalRailways(station);
    var hasRailIcon = stationHasRail(station);
    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>域外铁路</span><small>' + (hasRailIcon ? pad2(externalRailways.length) + ' 条' : '') + '</small></div>');
    if (!hasRailIcon) {
      parts.push('<div class="inspector-empty-note">域外铁路只对带「火车站」图标的车站开放。先在上方启用火车站，再添加域外铁路。</div>');
    } else {
      if (externalRailways.length) {
        parts.push('<div class="external-rail-list">');
        externalRailways.forEach(function (rail) {
          var externalAttrs = ' data-external-id="' + escapeXml(rail.id) + '"';
          parts.push('<div class="external-rail-item">');
          parts.push('<div class="external-rail-row">');
          parts.push('<input type="color" class="external-rail-color" data-field="external-rail-color" data-external-id="' + escapeXml(rail.id) + '" value="' + escapeXml(rail.color) + '" aria-label="域外铁路颜色">');
          parts.push('<input type="text" class="text-input is-mono external-rail-code" data-field="external-rail-code" data-external-id="' + escapeXml(rail.id) + '" maxlength="12" value="' + escapeXml(rail.code) + '" placeholder="如：京广线" aria-label="域外铁路编号或名称" autocomplete="off">');
          parts.push('<button type="button" class="sequence-button is-danger external-rail-delete" data-action="remove-external-rail" data-external-id="' + escapeXml(rail.id) + '" title="删除域外铁路" aria-label="删除域外铁路">' + icon('trash') + '</button>');
          parts.push('</div>');
          parts.push(colorHexRowMarkup(rail.color, "external-rail-color-hex", externalAttrs, null));
          parts.push(colorPresetRowMarkup(LINE_COLOR_PRESETS, rail.color, "set-external-rail-color", externalAttrs));
          parts.push('</div>');
        });
        parts.push('</div>');
      } else {
        parts.push('<div class="inspector-empty-note">尚未添加域外铁路。每座火车站可以关联 1～n 条域外铁路。</div>');
      }
      parts.push('<button type="button" class="mini-action external-rail-add" data-action="add-external-rail"' + (externalRailways.length >= MAX_EXTERNAL_RAILWAYS ? ' disabled' : '') + '>' + icon('plus') + '添加域外铁路</button>');
      parts.push('<div class="field-label-row" style="margin-top:11px;"><label>' + (stationHasMergedIcons(station) ? "合并图标位置" : "火车站徽标位置") + '</label><button type="button" class="field-auto-button" data-action="auto-rail-badge" title="恢复徽标自动避让">自动避让</button></div>');
      parts.push('<p class="field-hint" style="margin-top:5px;">拖动徽标可定位，自动避让会重置位置。</p>');
      parts.push('<p class="field-hint" style="margin-top:7px;">域外铁路的编号牌与火车站图标并排显示。换乘站的渐变色包含域外铁路的颜色。域外铁路不计入线路总数。</p>');
    }
    parts.push('</section>');

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>标签位置</span><small>' + escapeXml(directionLabelText(activeDirection)) + '</small></div>');
    var activeAlign = station.labelAlign || "auto";
    parts.push('<div class="field-label-row" style="margin-bottom:7px;"><label>文字对齐</label></div>');
    parts.push('<div class="segmented label-align-segmented" role="group" aria-label="站名与英文名文字对齐">');
    [['auto', '跟随位置'], ['left', '左对齐'], ['center', '居中'], ['right', '右对齐']].forEach(function (item) {
      parts.push('<button type="button" data-action="set-label-align" data-value="' + item[0] + '" class="' + (activeAlign === item[0] ? "is-active" : "") + '" aria-pressed="' + (activeAlign === item[0]) + '" title="' + item[1] + '">' + item[1] + '</button>');
    });
    parts.push('</div>');
    parts.push('<p class="field-hint" style="margin:7px 0 10px;">中英文站名共用同一种对齐方式。</p>');
    parts.push('<div class="label-grid-wrap">');
    parts.push('<div class="label-grid" role="group" aria-label="站名标签位置">');
    LABEL_DIRECTIONS.forEach(function (direction) {
      var centerClass = direction === "auto" ? " center" : "";
      parts.push('<button type="button" class="' + (activeDirection === direction ? "is-active" : "") + centerClass + '" data-action="set-label-position" data-value="' + direction + '" title="' + escapeXml(directionLabelText(direction)) + '" aria-label="' + escapeXml(directionLabelText(direction)) + '" aria-pressed="' + (activeDirection === direction) + '">' + directionArrow(direction) + '</button>');
    });
    parts.push('</div>');
    if (activeDirection === "free") {
      parts.push('<p class="field-hint" style="margin:7px 0 0;">已手动定位。</p>');
    }
    parts.push('<div class="label-grid-help"><strong>站名避让</strong><span>拖动站名可手动定位。选「自动」重新避让。</span></div>');
    parts.push('</div>');
    parts.push('</section>');

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>精确坐标</span></div>');
    parts.push('<div class="field-row">');
    parts.push('<div class="field"><label for="stationXInput">X 坐标</label><input class="text-input is-mono" id="stationXInput" data-field="station-x" type="number" min="' + (WORLD_MIN + 16) + '" max="' + (WORLD_MAX - 16) + '" step="1" value="' + station.x + '"></div>');
    parts.push('<div class="field"><label for="stationYInput">Y 坐标</label><input class="text-input is-mono" id="stationYInput" data-field="station-y" type="number" min="' + (WORLD_MIN + 16) + '" max="' + (WORLD_MAX - 16) + '" step="1" value="' + station.y + '"></div>');
    parts.push('</div>');
    parts.push('</section>');

    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>接入线路</span><small>' + refs.length + ' 条</small></div>');
    if (project.lines.length === 0) {
      parts.push('<div class="inspector-empty-note">还没有线路。新建一条线路后，可在这里把车站设为换乘站。</div>');
    } else {
      parts.push('<div class="membership-list">');
      project.lines.forEach(function (line) {
        var checked = line.stations.indexOf(station.id) !== -1;
        parts.push('<label class="membership-row">');
        parts.push('<input type="checkbox" data-field="station-membership" data-line-id="' + escapeXml(line.id) + '" ' + (checked ? "checked" : "") + ' aria-label="接入 ' + escapeXml(displayLineName(line)) + '">');
        parts.push('<span class="membership-swatch" style="background:' + escapeXml(line.color) + '"></span>');
        parts.push('<span class="membership-name">' + escapeXml(displayLineName(line)) + '</span>');
        parts.push('<span class="membership-count">' + line.stations.length + ' ST</span>');
        parts.push('</label>');
      });
      parts.push('</div>');
      parts.push('<p class="field-hint" style="margin-top:7px;">新接入的线路会把车站追加到该线路末端。</p>');
    }
    parts.push('</section>');

    var transferLinks = transferLinksForStation(station.id);
    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>站外换乘</span></div>');
    if (transferLinks.length) {
      parts.push('<div class="transfer-link-list">');
      transferLinks.forEach(function (link) {
        var other = getStation(link.from === station.id ? link.to : link.from);
        if (!other) return;
        var isVirtual = link.kind !== "passage";
        parts.push('<div class="transfer-link-row">');
        parts.push('<span class="transfer-link-sample ' + (isVirtual ? "is-virtual" : "is-passage") + '"></span>');
        parts.push('<div class="transfer-link-main"><strong title="' + escapeXml(displayStationName(other)) + '">' + escapeXml(truncateText(displayStationName(other), 12)) + '</strong><small>' + transferLinkKindLabel(link.kind) + '</small></div>');
        parts.push('<button type="button" class="mini-action" data-action="delete-transfer-link" data-link-id="' + escapeXml(link.id) + '">断开</button>');
        parts.push('</div>');
      });
      parts.push('</div>');
    } else {
      parts.push('<div class="inspector-empty-note">尚未设置站外换乘。</div>');
    }
    parts.push('<div class="transfer-link-actions">');
    parts.push('<button type="button" class="mini-action" data-action="begin-transfer-link" data-kind="virtual"><span class="transfer-link-sample is-virtual"></span>虚拟换乘</button>');
    parts.push('<button type="button" class="mini-action" data-action="begin-transfer-link" data-kind="passage"><span class="transfer-link-sample is-passage"></span>跨站通道</button>');
    parts.push('</div>');
    if (ui.transferLinkMode && ui.transferLinkMode.fromId === station.id) {
      parts.push('<div class="transfer-link-mode"><span>正在选择另一座车站…</span><button type="button" class="mini-action" data-action="cancel-transfer-link">取消</button></div>');
    }
    parts.push('<p class="field-hint" style="margin-top:7px;">点线表示虚拟换乘，双线表示跨站通道。选好类型后，点击图上的另一座车站。</p>');
    parts.push('</section>');

    parts.push('<section class="inspector-section">');
    parts.push('<button type="button" class="action-button is-danger" data-action="delete-station">' + icon("trash") + '从线网中删除车站</button>');
    parts.push(inspectorTipMarkup("换乘站会根据接入的域内线路和域外铁路自动识别。取消勾选线路只会移除该线路的接驳，不会删除车站。", "target"));
    parts.push('</section>');

    parts.push('</div></div>');
    return parts.join("");
  }

  function textBoxInspectorMarkup(box) {
    var theme = getTheme();
    var metrics = textBoxMetrics(box);
    var rawText = String(box.text == null ? "" : box.text);
    var title = rawText.split("\n")[0].trim() || "文本框";
    var parts = [];
    parts.push('<div class="inspector-shell">');
    var boxFontLabel = TEXT_BOX_FONTS[textBoxFontKey(box)].label;
    var boxTextColor = textBoxTextColor(box, theme);
    parts.push(inspectorHeaderMarkup(title.length > 18 ? title.slice(0, 18) + "…" : title, "自由标注 · 字号 " + formatNumber(metrics.fontSize) + " · " + boxFontLabel + " · 导出时保留", boxTextColor));
    parts.push('<div class="inspector-scroll">');
    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>文本内容</span></div>');
    parts.push('<textarea class="text-input textarea-input" data-field="textbox-text" maxlength="800" rows="5" placeholder="输入标注文字，可换行">' + escapeXml(rawText) + '</textarea>');
    parts.push('<p class="field-hint" style="margin-top:7px;">支持多行文字。文本框可自由拖动，导出 PNG / SVG 时会保留。</p>');
    parts.push('</section>');
    var textFont = textBoxFontKey(box);
    var textColor = textBoxTextColor(box, theme);
    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>字体与颜色</span></div>');
    parts.push('<div class="field"><label for="textBoxFontInput">字体</label><select class="select-input" id="textBoxFontInput" data-field="textbox-font">');
    Object.keys(TEXT_BOX_FONTS).forEach(function (key) {
      parts.push('<option value="' + key + '"' + (textFont === key ? ' selected' : '') + '>' + escapeXml(TEXT_BOX_FONTS[key].label) + '</option>');
    });
    parts.push('</select></div>');
    parts.push('<div class="field" style="margin-top:12px;"><label for="textBoxColorInput">文字颜色</label><div class="textbox-color-row"><input class="textbox-color-input" id="textBoxColorInput" data-field="textbox-color" type="color" value="' + escapeXml(textColor) + '" aria-label="文本框文字颜色"><input class="text-input is-mono color-hex-input" id="textBoxColorHexInput" data-field="textbox-color-hex" type="text" maxlength="7" value="' + escapeXml(textColor) + '" placeholder="#RRGGBB" spellcheck="false" autocomplete="off" aria-label="文本框文字颜色十六进制值"></div></div>');
    parts.push(colorPresetRowMarkup(LINE_COLOR_PRESETS, textColor, "set-textbox-color", ""));
    parts.push('<p class="field-hint" style="margin-top:7px;">支持取色器、十六进制值和默认色板；所有颜色选择控件均支持十六进制输入和默认色板，线路、文本框与域外铁路保留原生取色器；字体和颜色会随工程保存，并在 SVG / PNG 导出中保留。</p>');
    parts.push('</section>');
    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>字号</span></div>');
    parts.push('<div class="range-field">');
    parts.push('<div class="range-header"><label for="textBoxFontSizeInput">字体大小</label><span class="range-value" data-range-value="textbox-font-size">' + formatNumber(metrics.fontSize) + '</span></div>');
    parts.push('<input class="range-input" id="textBoxFontSizeInput" data-field="textbox-font-size" type="range" min="8" max="96" step="1" value="' + formatNumber(metrics.fontSize) + '" style="--range-progress:' + Math.round(((metrics.fontSize - 8) / 88) * 100) + '%" aria-label="文本框字体大小">');
    parts.push('</div>');
    parts.push('</section>');
    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>位置</span></div>');
    parts.push('<p class="field-hint is-mono" style="margin:0;">X ' + formatNumber(box.x) + ' / Y ' + formatNumber(box.y) + '</p>');
    parts.push('</section>');
    parts.push('<section class="inspector-section">');
    parts.push('<button type="button" class="action-button is-danger" data-action="delete-textbox" data-textbox-id="' + escapeXml(box.id) + '">' + icon("trash") + '删除文本框</button>');
    parts.push(inspectorTipMarkup("文本框可自由拖动；字号会同步改变文本框尺寸。", "target"));
    parts.push('</section>');
    parts.push('</div></div>');
    return parts.join("");
  }

  function virtualInspectorMarkup(node) {
    var theme = getTheme();
    var connected = project.lines.filter(function (line) { return lineContainsVirtual(line, node.id); });
    var active = getLine(ui.activeLineId);
    var canLink = active && connected.every(function (line) { return line.id !== active.id; });
    var parts = [];
    parts.push('<div class="inspector-shell">');
    parts.push(inspectorHeaderMarkup("线路定位点", "不属于车站 · 仅用于调整线路走向 · 导出时隐藏", theme.accent));
    parts.push('<div class="inspector-scroll">');
    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>定位说明</span></div>');
    parts.push('<p class="field-hint" style="margin-top:0;">虚拟节点会让线路经过这个位置，但不会显示站点标记、站名，也不会计入线路的站点数量。导出的 PNG / SVG 中完全隐藏。</p>');
    parts.push('</section>');
    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>已接入线路</span><small>' + connected.length + ' 条</small></div>');
    if (!connected.length) {
      parts.push('<div class="inspector-empty-note">尚未接入线路。使用「连站」工具点击此菱形，或在下方接入当前线路。</div>');
    } else {
      parts.push('<div class="membership-list">');
      connected.forEach(function (line) {
        parts.push('<div class="membership-row">');
        parts.push('<span class="membership-swatch" style="background:' + escapeXml(line.color) + '"></span>');
        parts.push('<button type="button" class="membership-name" data-action="select-line" data-line-id="' + escapeXml(line.id) + '" style="text-align:left;background:none;border:0;padding:0;color:inherit;">' + escapeXml(displayLineName(line)) + '</button>');
        parts.push('<span class="membership-count">已接入</span>');
        parts.push('<button type="button" class="mini-action" data-action="unlink-virtual-from-line" data-virtual-id="' + escapeXml(node.id) + '" data-line-id="' + escapeXml(line.id) + '" style="margin-left:auto;">断开</button>');
        parts.push('</div>');
      });
      parts.push('</div>');
    }
    if (canLink) {
      parts.push('<button type="button" class="mini-action" style="width:100%;margin-top:9px;" data-action="link-virtual-to-line" data-virtual-id="' + escapeXml(node.id) + '">' + icon("link") + '接入当前线路「' + escapeXml(displayLineName(active)) + '」</button>');
    }
    parts.push('</section>');
    parts.push('<section class="inspector-section">');
    parts.push('<div class="section-label"><span>位置</span></div>');
    parts.push('<p class="field-hint is-mono" style="margin:0;">X ' + formatNumber(node.x) + ' / Y ' + formatNumber(node.y) + '</p>');
    parts.push('</section>');
    parts.push('<section class="inspector-section">');
    parts.push('<button type="button" class="action-button is-danger" data-action="delete-virtual-node" data-virtual-id="' + escapeXml(node.id) + '">' + icon("trash") + '删除虚拟节点</button>');
    parts.push(inspectorTipMarkup("虚拟节点可同时接入多条线路；同一个节点移动后，所有接入线路都会同步改变走向。", "target"));
    parts.push('</section>');
    parts.push('</div></div>');
    return parts.join("");
  }

  function renderInspector() {
    if (!el.inspectorContent) return;
    if (ui.selection && ui.selection.type === "line" && !getLine(ui.selection.id)) ui.selection = null;
    if (ui.selection && ui.selection.type === "station" && !getStation(ui.selection.id)) ui.selection = null;
    if (ui.selection && ui.selection.type === "virtual" && !getVirtualNode(ui.selection.id)) ui.selection = null;
    if (ui.selection && ui.selection.type === "textbox" && !getTextBox(ui.selection.id)) ui.selection = null;
    var line = getSelectedLine();
    var station = getSelectedStation();
    var virtual = getSelectedVirtual();
    var textBox = getSelectedTextBox();
    if (line) {
      el.inspectorContent.innerHTML = lineInspectorMarkup(line);
    } else if (station) {
      el.inspectorContent.innerHTML = stationInspectorMarkup(station);
    } else if (textBox) {
      el.inspectorContent.innerHTML = textBoxInspectorMarkup(textBox);
    } else if (virtual) {
      el.inspectorContent.innerHTML = virtualInspectorMarkup(virtual);
    } else {
      el.inspectorContent.innerHTML = projectInspectorMarkup();
    }
  }

  function renderStatus() {
    if (!el.statusText || !el.statusSwatch) return;
    var line = getSelectedLine();
    var station = getSelectedStation();
    var active = currentLine();
    if (line) {
      el.statusSwatch.style.background = line.color;
      el.statusText.textContent = displayLineName(line) + " · " + line.stations.length + " 座车站";
    } else if (station) {
      var refs = linesForStation(station.id);
      el.statusSwatch.style.background = refs[0] ? refs[0].color : getTheme().faint;
      var iconNames = stationIconNames(station);
      var kind = stationService(station, refs).transferLineCount > 1 ? "换乘站" : (refs.length ? "车站" : "未接入线路");
      el.statusText.textContent = displayStationName(station) + " · " + (iconNames.length ? iconNames.join("、") + " · " : "") + kind;
    } else if (getSelectedTextBox()) {
      var selectedTextBox = getSelectedTextBox();
      el.statusSwatch.style.background = getTheme().ink;
      el.statusText.textContent = "文本框 · 字号 " + formatNumber(textBoxMetrics(selectedTextBox).fontSize) + " · " + TEXT_BOX_FONTS[textBoxFontKey(selectedTextBox)].label;
    } else if (getSelectedVirtual()) {
      var selectedVirtual = getSelectedVirtual();
      var virtualLineCount = project.lines.filter(function (item) { return lineContainsVirtual(item, selectedVirtual.id); }).length;
      el.statusSwatch.style.background = getTheme().accent;
      el.statusText.textContent = "虚拟节点 · " + virtualLineCount + " 条线路 · 导出时隐藏";
    } else if (active) {
      el.statusSwatch.style.background = active.color;
      el.statusText.textContent = "当前线路 · " + displayLineName(active) + "  /  " + active.stations.length + " 站";
    } else {
      el.statusSwatch.style.background = "#f3eee4";
      el.statusText.textContent = "空白线网 · 单击画布创建第一条线路";
    }
  }

  function renderChrome() {
    if (!el.topProjectTitle) return;
    var active = currentLine();
    el.topProjectTitle.textContent = displayTitle();
    document.title = displayTitle() === "秋鹿铁道" ? "秋鹿铁道 · 城市轨道线网编辑器" : displayTitle() + " · 秋鹿铁道";
    if (el.docButton) {
      el.docButton.title = "打开「" + displayTitle() + "」的项目设置";
    }
    if (el.lineCountBadge) el.lineCountBadge.textContent = project.lines.length;

    Array.prototype.forEach.call(el.toolGrid.querySelectorAll("[data-tool]"), function (button) {
      var isActive = button.getAttribute("data-tool") === ui.tool;
      button.setAttribute("aria-pressed", String(isActive));
    });
    el.workspace.setAttribute("data-tool", ui.tool);
    el.workspace.classList.toggle("is-space-ready", ui.spacePressed);

    var hint = "";
    if (ui.tool === "station") {
      hint = active
        ? "单击空白处，向「" + displayLineName(active) + "」添加车站"
        : "单击空白处创建线路并放置第一站";
    } else if (ui.tool === "link") {
      hint = active
        ? "点选车站或虚拟节点，接入「" + displayLineName(active) + "」"
        : "请先新建或选择一条线路，再接入已有车站或虚拟节点";
    } else if (ui.tool === "virtual") {
      hint = "单击线路插入节点，或在空白处添加独立节点";
    } else if (ui.tool === "text") {
      hint = "单击画布放置文本框，在属性面板编辑文字";
    }
    el.toolHint.hidden = !hint;
    if (hint) {
      el.toolHintText.textContent = hint;
      el.toolHint.title = hint;
    }

    el.gridButton.classList.toggle("is-active", project.showGrid);
    el.gridButton.setAttribute("aria-pressed", project.showGrid ? "true" : "false");

    renderStatus();
    updateHistoryButtons();
  }

  function renderAll() {
    reconcileUi();
    renderLineList();
    renderMap();
    renderInspector();
    renderChrome();
  }

  /* ---------- Selection and tools ---------- */

  function selectLine(lineId, options) {
    var line = getLine(lineId);
    if (!line) return;
    ui.selection = { type: "line", id: line.id };
    ui.activeLineId = line.id;
    ui.guides = null;
    renderMap();
    renderLineList();
    renderInspector();
    renderChrome();
    closeMenus();
    if (options && options.openDrawer && window.matchMedia("(max-width:1080px)").matches) {
      closeSidebarDrawer();
      openInspectorDrawer();
    }
  }

  function selectStation(stationId, options) {
    var station = getStation(stationId);
    if (!station) return;
    ui.selection = { type: "station", id: station.id };
    var refs = linesForStation(station.id);
    if (refs.length) ui.activeLineId = refs[0].id;
    ui.guides = null;
    renderMap();
    renderLineList();
    renderInspector();
    renderChrome();
    closeMenus();
    if (options && options.openDrawer && window.matchMedia("(max-width:1080px)").matches) {
      closeSidebarDrawer();
      openInspectorDrawer();
    }
  }

  function selectVirtualNode(nodeId, options) {
    var node = getVirtualNode(nodeId);
    if (!node) return;
    ui.selection = { type: "virtual", id: node.id };
    ui.guides = null;
    renderMap();
    renderLineList();
    renderInspector();
    renderChrome();
    closeMenus();
    if (options && options.openDrawer && window.matchMedia("(max-width:1080px)").matches) {
      closeSidebarDrawer();
      openInspectorDrawer();
    }
  }

  function selectTextBox(boxId, options) {
    var box = getTextBox(boxId);
    if (!box) return;
    ui.selection = { type: "textbox", id: box.id };
    ui.guides = null;
    renderMap();
    renderLineList();
    renderInspector();
    renderChrome();
    closeMenus();
    if (options && options.openDrawer && window.matchMedia("(max-width:1080px)").matches) {
      closeSidebarDrawer();
      openInspectorDrawer();
    }
  }

  function selectNothing(options) {
    ui.selection = null;
    ui.guides = null;
    renderMap();
    renderLineList();
    renderInspector();
    renderChrome();
    if (options && options.focusTitle) {
      window.setTimeout(function () {
        focusInspectorField("project-title");
      }, 40);
    }
  }

  function setTool(tool) {
    if (tool === "link" && !currentLine()) {
      showToast("请先新建一条线路，再使用连站工具。", "error");
      tool = "select";
    }
    ui.tool = tool;
    ui.drag = null;
    ui.guides = null;
    renderChrome();
    if (window.matchMedia("(max-width:860px)").matches) {
      closeSidebarDrawer();
    }
    if ((tool === "station" || tool === "link" || tool === "virtual" || tool === "text") && window.matchMedia("(max-width:1080px)").matches) {
      closeInspectorDrawer();
    }
    if (tool !== "pan") el.workspace.classList.remove("is-panning");
  }

  function focusInspectorField(field) {
    if (!el.inspector) return;
    var input = el.inspector.querySelector('[data-field="' + field + '"]');
    if (input) {
      try { input.focus({ preventScroll: false }); } catch (error) { input.focus(); }
      if (typeof input.select === "function" && input.type !== "color") {
        try { input.select(); } catch (error) {}
      }
    }
  }

  /* ---------- Toasts and save state ---------- */

  function showToast(message, tone, duration) {
    if (!el.toastContainer) return;
    var toast = document.createElement("div");
    toast.className = "toast";
    toast.setAttribute("data-tone", tone || "info");
    var iconName = tone === "error" ? "x" : (tone === "success" ? "check" : "help");
    toast.innerHTML = '<span class="toast-icon">' + icon(iconName) + '</span><span class="toast-message"></span>';
    toast.querySelector(".toast-message").textContent = message;
    while (el.toastContainer.children.length >= 3) {
      el.toastContainer.removeChild(el.toastContainer.firstChild);
    }
    el.toastContainer.appendChild(toast);
    window.setTimeout(function () {
      if (!toast.parentNode) return;
      toast.classList.add("is-leaving");
      window.setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 200);
    }, duration || 2800);
  }

  var storageWarningShown = false;
  var unreadableLocalProject = null;

  function setSaveState(state) {
    ui.saveState = state;
    if (!el.saveState) return;
    el.saveState.classList.toggle("is-saving", state === "saving");
    el.saveState.classList.toggle("is-error", state === "error");
    var text = state === "saving" ? "正在保存…" : state === "error" ? "本地保存不可用" : "已保存在本机";
    el.saveStateText.textContent = text;
  }

  function saveLocalNow() {
    try {
      var storage = window.localStorage;
      if (unreadableLocalProject !== null) {
        storage.setItem(STORAGE_KEY + ".recovery." + Date.now(), unreadableLocalProject);
        unreadableLocalProject = null;
      }
      storage.setItem(STORAGE_KEY, JSON.stringify({
        format: "qiulu-railway",
        version: 1,
        savedAt: new Date().toISOString(),
        project: project
      }));
      setSaveState("saved");
      return true;
    } catch (error) {
      setSaveState("error");
      if (!storageWarningShown) {
        storageWarningShown = true;
        showToast("本地保存失败，请导出工程文件以保留修改。", "error", 3800);
      }
      return false;
    }
  }

  function scheduleSave() {
    if (!ui.initialised) return;
    setSaveState("saving");
    window.clearTimeout(ui.saveTimer);
    ui.saveTimer = window.setTimeout(flushScheduledSave, 260);
  }

  function flushScheduledSave() {
    if (ui.saveTimer === null) return;
    window.clearTimeout(ui.saveTimer);
    ui.saveTimer = null;
    saveLocalNow();
  }

  /* ---------- View transform ---------- */

  function applyView() {
    var scene = el.mapSvg ? el.mapSvg.querySelector("#scene") : null;
    if (scene) {
      scene.setAttribute("transform", "translate(" + ui.view.tx + " " + ui.view.ty + ") scale(" + ui.view.scale + ")");
    }
    if (el.zoomValue) {
      el.zoomValue.textContent = Math.round(ui.view.scale * 100) + "%";
    }
  }

  function fitView(silent) {
    if (!el.workspace) return;
    var rect = el.workspace.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var bounds = measureContentBounds();
    var width = bounds ? bounds.width : 1200;
    var height = bounds ? bounds.height : 800;
    var centerX = bounds ? bounds.centerX : 0;
    var centerY = bounds ? bounds.centerY : 0;
    var padX = rect.width < 600 ? 20 : Math.min(46, rect.width * 0.04);
    var padY = rect.height < 500 ? 24 : Math.min(52, rect.height * 0.055);
    var scale = Math.min((rect.width - padX * 2) / Math.max(1, width), (rect.height - padY * 2) / Math.max(1, height));
    scale = clamp(scale, 0.12, 3.2);
    ui.view.scale = scale;
    ui.view.tx = rect.width / 2 - centerX * scale;
    ui.view.ty = rect.height / 2 - centerY * scale;
    applyView();
    if (!silent) closeMenus();
  }

  function zoomAt(clientX, clientY, factor) {
    if (!el.workspace) return;
    var rect = el.workspace.getBoundingClientRect();
    var localX = clientX - rect.left;
    var localY = clientY - rect.top;
    var worldX = (localX - ui.view.tx) / ui.view.scale;
    var worldY = (localY - ui.view.ty) / ui.view.scale;
    var nextScale = clamp(ui.view.scale * factor, 0.12, 3.2);
    ui.view.scale = nextScale;
    ui.view.tx = localX - worldX * nextScale;
    ui.view.ty = localY - worldY * nextScale;
    applyView();
  }

  function zoomAtCenter(factor) {
    var rect = el.workspace.getBoundingClientRect();
    zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, factor);
  }

  function resetZoom() {
    var rect = el.workspace.getBoundingClientRect();
    var localX = rect.width / 2;
    var localY = rect.height / 2;
    var worldX = (localX - ui.view.tx) / ui.view.scale;
    var worldY = (localY - ui.view.ty) / ui.view.scale;
    ui.view.scale = 1;
    ui.view.tx = localX - worldX;
    ui.view.ty = localY - worldY;
    applyView();
  }

  /* ---------- Sidebar and inspector drawers ---------- */

  function openInspectorDrawer() {
    closeSidebarDrawer();
    document.body.classList.add("inspector-open");
    el.inspectorToggle.setAttribute("aria-expanded", "true");
  }

  function closeInspectorDrawer() {
    document.body.classList.remove("inspector-open");
    el.inspectorToggle.setAttribute("aria-expanded", "false");
  }

  function openSidebarDrawer() {
    closeInspectorDrawer();
    document.body.classList.add("sidebar-open");
    el.sidebarToggle.setAttribute("aria-expanded", "true");
  }

  function closeSidebarDrawer() {
    document.body.classList.remove("sidebar-open");
    el.sidebarToggle.setAttribute("aria-expanded", "false");
  }

  function closeDrawers() {
    closeInspectorDrawer();
    closeSidebarDrawer();
  }

/* =========================================================
     Dialogs
     ========================================================= */

  function openModal(content, options) {
    options = options || {};
    if (modalState.open) closeModal(false);
    closeMenus();
    closeDrawers();
    modalState.returnFocus = document.activeElement;
    modalState.onClose = typeof options.onClose === "function" ? options.onClose : null;
    el.modalContent.innerHTML = content;
    el.modalPanel.classList.toggle("is-wide", Boolean(options.wide));
    el.modalBackdrop.hidden = false;
    modalState.open = true;
    document.body.classList.add("modal-open");
    window.setTimeout(function () {
      var focusTarget = null;
      if (options.initialFocus) focusTarget = el.modalContent.querySelector(options.initialFocus);
      if (!focusTarget) focusTarget = el.modalContent.querySelector("input, select, textarea, .modal-action");
      if (!focusTarget) focusTarget = el.modalClose;
      if (focusTarget) focusTarget.focus();
    }, 30);
  }

  function closeModal(triggerCallback) {
    if (!modalState.open) return;
    var callback = modalState.onClose;
    var returnFocus = modalState.returnFocus;
    modalState.open = false;
    modalState.onClose = null;
    modalState.returnFocus = null;
    el.modalBackdrop.hidden = true;
    el.modalContent.innerHTML = "";
    el.modalPanel.classList.remove("is-wide");
    document.body.classList.remove("modal-open");
    if (triggerCallback && callback) callback();
    if (returnFocus && document.contains(returnFocus)) {
      window.setTimeout(function () { try { returnFocus.focus(); } catch (error) {} }, 20);
    }
  }

  function askConfirm(options) {
    options = options || {};
    return new Promise(function (resolve) {
      var settled = false;
      var html = [];
      html.push('<div class="confirm-icon">' + icon(options.icon || "trash") + '</div>');
      html.push('<h2 class="modal-title" id="modalTitle">' + escapeXml(options.title || "确认操作") + '</h2>');
      html.push('<p class="confirm-message">' + (options.message || "") + '</p>');
      html.push('<div class="modal-actions">');
      html.push('<button type="button" class="modal-action" id="confirmCancel">取消</button>');
      html.push('<button type="button" class="modal-action ' + (options.danger ? "is-danger" : "is-primary") + '" id="confirmAccept">' + escapeXml(options.confirmLabel || "确认") + '</button>');
      html.push('</div>');
      openModal(html.join(""), {
        onClose: function () {
          if (settled) return;
          settled = true;
          resolve(false);
        },
        initialFocus: "#confirmAccept"
      });
      function finish(value) {
        if (settled) return;
        settled = true;
        closeModal(false);
        resolve(value);
      }
      byId("confirmCancel").addEventListener("click", function () { finish(false); });
      byId("confirmAccept").addEventListener("click", function () { finish(true); });
    });
  }

  function openHelpDialog() {
    var html = [];
    html.push('<h2 class="modal-title" id="modalTitle" tabindex="-1">快捷键与帮助</h2>');
    html.push('<p class="modal-description">秋鹿铁道会自动保存到本机。通过「文件」备份工程，通过「导出」生成 SVG 或 PNG。</p>');
    html.push('<div class="help-section-title">快捷操作</div>');
    html.push('<div class="help-grid">');
    var shortcuts = [
      ["选择工具", "V"],
      ["放置车站", "S"],
      ["接入已有站或虚拟节点", "L"],
      ["虚拟节点", "N"],
      ["文本框", "T"],
      ["平移画布", "H"],
      ["平移画布（临时）", "Space + 拖动"],
      ["适应内容", "0"],
      ["放大 / 缩小", "+ / −"],
      ["撤销", "⌘ / Ctrl Z"],
      ["重做", "⇧⌘ / Ctrl ⇧ Z"],
      ["保存工程", "⌘ / Ctrl S"],
      ["删除所选", "Delete"],
      ["取消 / 退出工具", "Esc"]
    ];
    shortcuts.forEach(function (item) {
      html.push('<div class="help-shortcut"><span>' + item[0] + '</span><kbd>' + item[1] + '</kbd></div>');
    });
    html.push('</div>');
    html.push('<div class="help-section-title">如何绘制</div>');
    html.push('<dl class="help-prose">' +
      '<dt>线路与车站</dt><dd>在「线路图层」中新建线路，用「车站」工具依次放置站点。切换到「选择」后，拖动车站调整走线，拖动站名、编号或图标调整位置。选中对象即可编辑属性。</dd>' +
      '<dt>换乘与贯通</dt><dd>用「连站」将已有站点接入当前线路。混合车站只计算普通铁路换乘，纯电车站可在电车线路间换乘。在端点换乘站选择贯通线路和方向，图上会显示一对箭头。</dd>' +
      '<dt>区间与虚拟节点</dt><dd>整条线路或各个区间可分别设置折线、弧线或直连，也能闭合成环。用「虚拟节点」点击线路插入定位点，或点击空白处创建独立节点。节点能拖动，也能用「连站」接入线路，导出时自动隐藏。</dd>' +
      '<dt>站名与图标</dt><dd>站名可手动定位或自动避让。车站可标注机场、港口及下界门等地标。多个图标可以横向或纵向合并，火车站可附加域外铁路编号和颜色。</dd>' +
      '<dt>文本框</dt><dd>选择「文本框」后点选画布，在属性面板里编辑多行文字与字号。拖动文本框调整位置，导出时保留标注。</dd></dl>');
    html.push('<div class="modal-actions"><button type="button" class="modal-action is-primary" id="helpDone">关闭帮助</button></div>');
    openModal(html.join(""), { wide: true, initialFocus: "#modalTitle" });
    byId("helpDone").addEventListener("click", function () { closeModal(false); });
  }

  function openNewLineDialog() {
    var defaults = nextLineDefaults();
    var chosenColor = defaults.color;
    var html = [];
    html.push('<h2 class="modal-title" id="modalTitle">新建线路</h2>');
    html.push('<p class="modal-description">创建后点选画布，放置第一座车站。</p>');
    html.push('<form class="modal-form" id="newLineForm" novalidate>');
    html.push('<div class="field-row route-basics">');
    html.push('<div class="field"><label for="newLineCodeInput">线路编号</label><input class="text-input is-mono" id="newLineCodeInput" type="text" maxlength="8" required value="' + escapeXml(defaults.code) + '" autocomplete="off"></div>');
    html.push('<div class="field"><label for="newLineNameInput">线路名称</label><input class="text-input" id="newLineNameInput" type="text" maxlength="40" required value="' + escapeXml(defaults.name) + '" autocomplete="off"></div>');
    html.push('<div class="field"><label for="newLineTypeInput">线路类型</label><select class="select-input" id="newLineTypeInput">' + lineTypeOptionsMarkup("standard") + '</select></div>');
    html.push('</div><div class="field route-colors"><div class="field-label-row"><label for="newLineColorHex">线路颜色</label><span class="field-hint">西安地铁色板 · 虚线表示未开通</span></div><div class="color-swatch-grid" id="newLineColors">');
    LINE_COLOR_PRESETS.forEach(function (preset) {
      var isSelected = preset.color.toUpperCase() === chosenColor.toUpperCase();
      var label = preset.name + (preset.planned ? "（规划）" : "") + " · " + preset.color;
      html.push('<button type="button" class="modal-color' + (isSelected ? ' is-selected' : '') + (preset.planned ? ' is-planned' : '') + '" style="background:' + preset.color + ';color:' + lineTagTextColor(preset.color) + '" data-color="' + preset.color + '" title="' + escapeXml(label) + '" aria-label="选择西安地铁' + escapeXml(label) + '" aria-pressed="' + isSelected + '">' + escapeXml(preset.line) + '</button>');
    });
    html.push('</div>');
    html.push('<div class="route-sample"><div class="color-hex-row"><span class="color-hex-prefix">HEX</span><input class="text-input is-mono color-hex-input" id="newLineColorHex" title="支持 #RGB 或 #RRGGBB" type="text" maxlength="7" value="' + escapeXml(chosenColor) + '" placeholder="#RRGGBB" spellcheck="false" autocomplete="off" aria-label="线路颜色十六进制值"></div>');
    html.push('<div class="line-dialog-preview"><span class="line-preview-swatch" id="newLineSwatch"></span><svg id="newLineStrip" class="line-preview-strip" viewBox="0 0 152 22" aria-hidden="true"></svg></div></div></div>');
    html.push('<div class="modal-actions"><button type="button" class="modal-action" id="newLineCancel">取消</button><button type="submit" class="modal-action is-primary">创建线路</button></div>');
    html.push('</form>');
    openModal(html.join(""), { initialFocus: "#newLineCodeInput" });

    var codeInput = byId("newLineCodeInput");
    var nameInput = byId("newLineNameInput");
    var typeInput = byId("newLineTypeInput");
    var swatch = byId("newLineSwatch");
    var strip = byId("newLineStrip");
    var colorHexInput = byId("newLineColorHex");

    function updatePreview() {
      swatch.textContent = codeInput.value.trim() || "—";
      swatch.style.background = chosenColor;
      swatch.style.color = lineTagTextColor(chosenColor);
      var tram = typeInput.value === "tram";
      var stripWidth = 10 * lineTypeWidthScale(typeInput.value);
      strip.innerHTML = trackStroke("M9 11H143", chosenColor, stripWidth, false, false, tram) +
        [9, 53.5, 98.5, 143].map(function (x) {
          return '<g transform="translate(' + x + ' 11)">' +
            stopSymbol(chosenColor, false, tram ? TRAM_STATION_MARKER_SCALE : 1, false, tram) + '</g>';
        }).join("");
      if (document.activeElement !== colorHexInput) colorHexInput.value = chosenColor;
      Array.prototype.forEach.call(byId("newLineColors").children, function (child) {
        var selected = String(child.getAttribute("data-color") || "").toUpperCase() === chosenColor.toUpperCase();
        child.classList.toggle("is-selected", selected);
        child.setAttribute("aria-pressed", String(selected));
      });
    }

    updatePreview();
    codeInput.addEventListener("input", updatePreview);
    typeInput.addEventListener("change", updatePreview);
    colorHexInput.addEventListener("input", function () {
      var normalized = normaliseHexColor(colorHexInput.value);
      if (!normalized) return;
      chosenColor = normalized;
      updatePreview();
    });
    colorHexInput.addEventListener("blur", function () {
      var normalized = normaliseHexColor(colorHexInput.value);
      if (normalized) colorHexInput.value = normalized;
      else colorHexInput.value = chosenColor;
    });
    byId("newLineColors").addEventListener("click", function (event) {
      var button = event.target.closest("[data-color]");
      if (!button) return;
      chosenColor = button.getAttribute("data-color");
      updatePreview();
    });
    byId("newLineCancel").addEventListener("click", function () { closeModal(false); });
    byId("newLineForm").addEventListener("submit", function (event) {
      event.preventDefault();
      var code = codeInput.value.trim();
      var name = nameInput.value.trim();
      if (!code) {
        codeInput.focus();
        codeInput.setCustomValidity("请输入线路编号");
        codeInput.reportValidity();
        codeInput.setCustomValidity("");
        return;
      }
      if (!name) {
        name = code + "号线";
      }
      var before = snapshot();
      var line = addLine({ code: code, name: name, color: chosenColor, type: typeInput.value });
      ui.activeLineId = line.id;
      ui.selection = { type: "line", id: line.id };
      ui.tool = "station";
      recordBefore(before);
      closeModal(false);
      renderAll();
      scheduleSave();
      showToast("已创建「" + displayLineName(line) + "」，单击画布放置首站。", "success", 3200);
    });
  }

  /* =========================================================
     Files and export
     ========================================================= */

  function fileBaseName() {
    var base = displayTitle().trim() || "qiulu-railway";
    return base.replace(/[\\/:*?"<>|\n\r]+/g, "-").replace(/\s+/g, "_").slice(0, 64) || "qiulu-railway";
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    window.setTimeout(function () {
      if (anchor.parentNode) anchor.parentNode.removeChild(anchor);
      URL.revokeObjectURL(url);
    }, 1200);
  }

  function saveProjectFile() {
    closeMenus();
    var payload = {
      format: "qiulu-railway",
      version: 1,
      exportedAt: new Date().toISOString(),
      project: project
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    downloadBlob(blob, fileBaseName() + ".metro.json");
    showToast("工程文件已保存，可随时重新导入。", "success");
  }

  function exportSvgFile(exportBox) {
    closeMenus();
    var box = exportBox || computeExportBox("1:1");
    if (!box) {
      showToast("当前没有可导出的显示内容。", "error", 2200);
      return;
    }
    var svg = buildExportSvg(box);
    var blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    downloadBlob(blob, fileBaseName() + ".svg");
    showToast("SVG 已导出（" + Math.round(box.width) + " × " + Math.round(box.height) + "）。", "success", 2400);
  }

  var pngExportRunning = false;

  function exportPngFile(exportBox) {
    closeMenus();
    if (pngExportRunning) return;
    var box = exportBox || computeExportBox("1:1");
    if (!box) {
      showToast("当前没有可导出的显示内容。", "error", 2200);
      return;
    }
    pngExportRunning = true;
    var outputWidth = exportPixels(box.width, 2);
    var outputHeight = exportPixels(box.height, 2);
    showToast("正在生成 " + outputWidth + " × " + outputHeight + " 高清 PNG…", "info", 1700);
    var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    ready.then(function () {
      var svg = buildExportSvg(box);
      var svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      var url = URL.createObjectURL(svgBlob);
      var image = new Image();
      image.onload = function () {
        try {
          var canvas = document.createElement("canvas");
          canvas.width = outputWidth;
          canvas.height = outputHeight;
          var context = canvas.getContext("2d");
          context.fillStyle = getTheme().bg;
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.imageSmoothingEnabled = true;
          context.imageSmoothingQuality = "high";
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(function (blob) {
            URL.revokeObjectURL(url);
            pngExportRunning = false;
            if (!blob) {
              showToast("PNG 生成失败，请重试。", "error");
              return;
            }
            downloadBlob(blob, fileBaseName() + "@2x.png");
            showToast("PNG 已导出（" + outputWidth + " × " + outputHeight + "）。", "success", 2400);
          }, "image/png");
        } catch (error) {
          URL.revokeObjectURL(url);
          pngExportRunning = false;
          showToast("浏览器无法生成 PNG，请尝试导出 SVG。", "error");
        }
      };
      image.onerror = function () {
        URL.revokeObjectURL(url);
        pngExportRunning = false;
        showToast("图片渲染失败，请尝试导出 SVG。", "error");
      };
      image.src = url;
    }).catch(function () {
      pngExportRunning = false;
      showToast("字体加载失败，请重试。", "error");
    });
  }

  function importProjectFromFile(file) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      showToast("工程文件过大，无法导入。", "error");
      return;
    }
    file.text().then(function (text) {
      var data = JSON.parse(text);
      var normalised = normaliseProject(data);
      var before = snapshot();
      project = normalised;
      ui.selection = null;
      ui.activeLineId = project.lines[0] ? project.lines[0].id : null;
      ui.tool = "select";
      ui.fieldBaseline = null;
      recordBefore(before);
      renderAll();
      fitView(true);
      scheduleSave();
      closeDrawers();
      showToast("工程「" + displayTitle() + "」已导入。", "success", 3200);
    }).catch(function (error) {
      var reason = error instanceof SyntaxError ? "文件不是有效的 JSON。" : (error && error.message ? error.message : "文件格式不正确");
      showToast("导入失败：" + reason, "error", 4200);
    });
  }

  /* =========================================================
     Editing commands
     ========================================================= */

  function renderAllPreserveScroll() {
    var scroll = el.inspector.querySelector(".inspector-scroll");
    var top = scroll ? scroll.scrollTop : 0;
    renderAll();
    var nextScroll = el.inspector.querySelector(".inspector-scroll");
    if (nextScroll) nextScroll.scrollTop = top;
  }

  function syncProjectControl(field, value) {
    var input = el.inspector.querySelector('[data-field="' + field + '"]');
    if (input) input.checked = value;
  }

  function toggleGridPreference() {
    var before = snapshot();
    project.showGrid = !project.showGrid;
    recordBefore(before);
    renderMap();
    renderChrome();
    syncProjectControl("project-grid-visible", project.showGrid);
    scheduleSave();
    showToast(project.showGrid ? "编辑网格已显示" : "编辑网格已隐藏", "info", 1400);
  }

  function setProjectChoice(field, value, allowed) {
    if (allowed.indexOf(value) === -1 || project[field] === value) return;
    var before = snapshot();
    project[field] = value;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function beginTransferLink(kind) {
    var station = getSelectedStation();
    if (!station || (kind !== "virtual" && kind !== "passage")) return;
    ui.transferLinkMode = { fromId: station.id, kind: kind };
    renderInspector();
    renderStatus();
    showToast("请点击另一座车站，建立" + transferLinkKindLabel(kind) + "。按 Esc 可取消。", "info", 3000);
  }

  function cancelTransferLink() {
    if (!ui.transferLinkMode) return;
    ui.transferLinkMode = null;
    renderInspector();
    renderStatus();
    showToast("已取消换乘连接。", "info", 1600);
  }

  function completeTransferLink(toId) {
    var mode = ui.transferLinkMode;
    if (!mode) return;
    var from = getStation(mode.fromId);
    var to = getStation(toId);
    if (!from || !to) {
      ui.transferLinkMode = null;
      renderInspector();
      return;
    }
    if (from.id === to.id) {
      showToast("请选择另一座车站。", "info", 1800);
      return;
    }
    if (transferLinkBetween(from.id, to.id)) {
      ui.transferLinkMode = null;
      renderAllPreserveScroll();
      showToast("这两座车站之间已经存在换乘连接。", "info", 2200);
      return;
    }
    var before = snapshot();
    project.transferLinks = project.transferLinks || [];
    project.transferLinks.push({ id: uid("transfer"), from: from.id, to: to.id, kind: mode.kind });
    ui.transferLinkMode = null;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
    showToast("已建立「" + displayStationName(from) + " — " + displayStationName(to) + "」的" + transferLinkKindLabel(mode.kind) + "。", "success", 2400);
  }

  function deleteTransferLink(linkId) {
    var link = (project.transferLinks || []).find(function (item) { return item.id === linkId; });
    if (!link) return;
    var from = getStation(link.from);
    var to = getStation(link.to);
    var before = snapshot();
    project.transferLinks = (project.transferLinks || []).filter(function (item) { return item.id !== link.id; });
    if (ui.transferLinkMode) ui.transferLinkMode = null;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
    showToast("已断开" + (from && to ? "「" + displayStationName(from) + " — " + displayStationName(to) + "」的" : "") + transferLinkKindLabel(link.kind) + "。", "info", 2200);
  }

  function resetComponentPosition(field, label) {
    var before = snapshot();
    var offset = componentOffset(field);
    if (!offset.x && !offset.y) {
      showToast(label + "已在默认位置。", "info", 1800);
      return;
    }
    project[field] = null;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
    showToast(label + "已复位。", "success", 2000);
  }

  function setTheme(themeKey) {
    if (!THEMES[themeKey] || project.theme === themeKey) return;
    var before = snapshot();
    project.theme = themeKey;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function setLineColor(color) {
    var line = getSelectedLine();
    if (!line || !isHexColor(color)) return;
    if (line.color.toUpperCase() === color.toUpperCase()) return;
    var before = snapshot();
    line.color = color;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function setTextBoxColor(color) {
    var box = getSelectedTextBox();
    var normalized = normaliseHexColor(color);
    if (!box || !normalized) return;
    if (String(box.color || "").toUpperCase() === normalized) return;
    var before = snapshot();
    box.color = normalized;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function setExternalRailColor(externalId, color) {
    var station = getSelectedStation();
    var normalized = normaliseHexColor(color);
    if (!station || !normalized || !externalId) return;
    var rail = stationExternalRailways(station).find(function (entry) { return entry.id === externalId; });
    if (!rail || String(rail.color || "").toUpperCase() === normalized) return;
    var before = snapshot();
    rail.color = normalized;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function setLineType(type) {
    var line = getSelectedLine();
    if (!line || line.type === type || normaliseLineType(type) !== type) return;
    commitFieldBaseline();
    var before = snapshot();
    line.type = type;
    line.width = LINE_TYPES[type].defaultWidth;
    recordBefore(before);
    renderAllPreserveScroll();
    var select = byId("lineTypeInput");
    if (select) select.focus({ preventScroll: true });
    scheduleSave();
  }

  function setPathStyle(style) {
    var line = getSelectedLine();
    if (!line || !LINE_STYLES[style]) return;
    var existing = line.intervalStyles || {};
    if (line.pathStyle === style && !Object.keys(existing).length) return;
    var before = snapshot();
    line.pathStyle = style;
    line.intervalStyles = {};
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function setLineIntervalStyle(fromKey, toKey, style) {
    var line = getSelectedLine();
    if (!line || !LINE_STYLES[style]) return;
    var intervals = lineNodeIntervals(line);
    var interval = intervals.find(function (entry) {
      return lineNodeKey(entry.from) === fromKey && lineNodeKey(entry.to) === toKey;
    });
    if (!interval) return;
    var key = lineIntervalKey(interval.from, interval.to);
    var current = lineIntervalStyle(line, interval);
    if (current === style) return;
    var before = snapshot();
    if (!line.intervalStyles || typeof line.intervalStyles !== "object") line.intervalStyles = {};
    if (style === line.pathStyle) delete line.intervalStyles[key];
    else line.intervalStyles[key] = style;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function toggleLineSegmentStatus(fromId, toId, flag) {
    var line = getSelectedLine();
    if (!line || (flag !== "elevated" && flag !== "unopened")) return;
    var from = getStation(fromId);
    var to = getStation(toId);
    if (!from || !to || fromId === toId) return;
    var adjacent = lineIntervalPairs(line).some(function (pair) {
      return (pair.from.id === fromId && pair.to.id === toId) ||
        (pair.from.id === toId && pair.to.id === fromId);
    });
    if (!adjacent) return;
    if (!Array.isArray(line.segments)) line.segments = [];
    var before = snapshot();
    var entry = findSegmentEntry(line, fromId, toId);
    if (!entry) {
      entry = { from: fromId, to: toId, elevated: false, unopened: false };
      line.segments.push(entry);
    }
    entry[flag] = !entry[flag];
    line.segments = line.segments.filter(function (segment) {
      return segment.elevated === true || segment.unopened === true;
    });
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function setStationLabelDirection(direction) {
    var station = getSelectedStation();
    if (!station || LABEL_DIRECTIONS.indexOf(direction) === -1) return;
    if (station.label === direction && !station.labelDx && !station.labelDy) return;
    var before = snapshot();
    station.label = direction;
    station.labelDx = 0;
    station.labelDy = 0;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function setLineThroughService(endpoint, value) {
    var line = getSelectedLine();
    if (!line || (endpoint !== "start" && endpoint !== "end")) return;
    var next = null;
    if (value) {
      var pieces = String(value).split("|");
      var target = getLine(pieces[0]);
      var direction = pieces[1];
      var station = lineEndpointStation(line, endpoint);
      if (!target || !station || target.id === line.id) return;
      if (target.stations.indexOf(station.id) === -1) return;
      if (availableThroughDirections(target, station.id).indexOf(direction) === -1) return;
      next = { lineId: target.id, direction: direction };
    }
    if (!line.throughService || typeof line.throughService !== "object") line.throughService = { start: null, end: null };
    var current = line.throughService[endpoint];
    if ((!current && !next) || (current && next && current.lineId === next.lineId && current.direction === next.direction)) return;
    var before = snapshot();
    line.throughService[endpoint] = next;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function setStationLabelAlign(align) {
    var station = getSelectedStation();
    if (!station || LABEL_ALIGNS.indexOf(align) === -1) return;
    if ((station.labelAlign || "auto") === align) return;
    var before = snapshot();
    station.labelAlign = align;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function addExternalRailway() {
    var station = getSelectedStation();
    if (!station) return;
    if (!stationHasRail(station)) {
      showToast("请先为该车站启用「火车站」图标。", "info", 2200);
      return;
    }
    if (!Array.isArray(station.externalRailways)) station.externalRailways = [];
    if (station.externalRailways.length >= MAX_EXTERNAL_RAILWAYS) {
      showToast("每座车站最多添加 " + MAX_EXTERNAL_RAILWAYS + " 条域外铁路。", "info", 2200);
      return;
    }
    var before = snapshot();
    var nextIndex = station.externalRailways.length;
    var colors = LINE_COLOR_PRESETS;
    station.externalRailways.push({
      id: uid("external"),
      code: "国铁" + (nextIndex + 1),
      color: colors[nextIndex % colors.length].color
    });
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
    var added = station.externalRailways[station.externalRailways.length - 1];
    window.setTimeout(function () {
      var input = el.inspector ? el.inspector.querySelector('[data-field="external-rail-code"][data-external-id="' + added.id + '"]') : null;
      if (input) {
        input.focus();
        input.select();
      }
    }, 60);
  }

  function autoRailBadge() {
    var station = getSelectedStation();
    if (!station) return;
    var merged = stationHasMergedIcons(station);
    var offsetKey = merged ? "merge" : "rail";
    if (!station.iconOffsets || !station.iconOffsets[offsetKey]) {
      showToast(merged ? "合并图标已在自动避让模式。" : "火车站徽标已在自动避让模式。", "info", 2000);
      return;
    }
    var before = snapshot();
    delete station.iconOffsets[offsetKey];
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
    showToast(merged ? "合并图标已恢复自动避让。" : "火车站徽标已恢复自动避让。", "success", 2200);
  }

  function removeExternalRailway(externalId) {
    var station = getSelectedStation();
    if (!station || !Array.isArray(station.externalRailways) || !externalId) return;
    var index = station.externalRailways.findIndex(function (rail) { return rail.id === externalId; });
    if (index === -1) return;
    var before = snapshot();
    station.externalRailways.splice(index, 1);
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function setRailStyle(scope, value) {
    var target = scope === "station" ? getSelectedStation() : project;
    if (!target) return;
    var style = scope === "station" && value === "" ? null : value;
    if (style !== null && !validRailStyle(style)) return;
    if (target.railIconStyle === style) return;
    var before = snapshot();
    target.railIconStyle = style;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function setStationIconMerge(mode) {
    var station = getSelectedStation();
    if (!station || ["separate", "horizontal", "vertical"].indexOf(mode) === -1) return;
    if ((station.iconMerge || "separate") === mode) return;
    var before = snapshot();
    station.iconMerge = mode;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function setStationIcon(iconKey) {
    var station = getSelectedStation();
    if (!station) return;
    if (iconKey && !STATION_ICON_TYPES[iconKey]) iconKey = "";
    var before = snapshot();
    var icons = stationIcons(station);
    var offsets = station.iconOffsets && typeof station.iconOffsets === "object" ? station.iconOffsets : {};
    var changed = false;
    if (iconKey) {
      var iconIndex = icons.indexOf(iconKey);
      if (iconIndex === -1) {
        icons.push(iconKey);
        changed = true;
      } else {
        icons.splice(iconIndex, 1);
        if (offsets[iconKey]) {
          delete offsets[iconKey];
        }
        changed = true;
      }
    } else if (icons.length || Object.keys(offsets).length) {
      icons = [];
      offsets = {};
      changed = true;
    }
    if (!changed) return;
    if (station.icon) delete station.icon;
    station.icons = icons;
    station.iconOffsets = offsets;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function autoTranslateSelectedStation() {
    var station = getSelectedStation();
    if (!station) return;
    if (!String(station.name || "").trim()) {
      showToast("请先填写中文站名。", "info", 2200);
      return;
    }
    var generated = autoEnglishName(station.name);
    if (!generated) {
      showToast("暂时无法生成英文名，请手动填写。", "error", 2600);
      return;
    }
    if (station.en === generated) {
      showToast("英文名已是最新。", "info", 1800);
      return;
    }
    var before = snapshot();
    station.en = generated;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function toggleStationVisibility(stationId) {
    var station = getStation(stationId);
    if (!station) return;
    var before = snapshot();
    station.visible = station.visible === false;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function moveLineStation(stationId, delta) {
    var line = getSelectedLine();
    if (!line) return;
    ensureLineNodes(line);
    var index = line.stations.indexOf(stationId);
    var nextIndex = index + delta;
    if (index < 0 || nextIndex < 0 || nextIndex >= line.stations.length) return;
    var targetStationId = line.stations[nextIndex];
    var firstNodeIndex = -1;
    var secondNodeIndex = -1;
    line.nodes.forEach(function (node, nodeIndex) {
      if (node.type !== "station") return;
      if (node.id === stationId) firstNodeIndex = nodeIndex;
      if (node.id === targetStationId) secondNodeIndex = nodeIndex;
    });
    if (firstNodeIndex < 0 || secondNodeIndex < 0) return;
    var before = snapshot();
    var temp = line.nodes[firstNodeIndex].id;
    line.nodes[firstNodeIndex].id = line.nodes[secondNodeIndex].id;
    line.nodes[secondNodeIndex].id = temp;
    syncLineStationsFromNodes(line);
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function removeStationFromLine(stationId) {
    var line = getSelectedLine();
    if (!line) return;
    var station = getStation(stationId);
    var index = line.stations.indexOf(stationId);
    if (!station || index === -1) return;
    var before = snapshot();
    removeStationFromLinePath(line, stationId);
    line.segments = lineSegmentEntries(line).filter(function (segment) {
      return segment.from !== stationId && segment.to !== stationId;
    });
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
    showToast("已将「" + displayStationName(station) + "」从 " + displayLineName(line) + " 移除，车站本身仍保留。", "info");
  }

  function reverseSelectedLine() {
    var line = getSelectedLine();
    if (!line || line.stations.length < 2) return;
    ensureLineNodes(line);
    var before = snapshot();
    line.nodes.reverse();
    syncLineStationsFromNodes(line);
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
    showToast("「" + displayLineName(line) + "」的行进方向已反转。", "info");
  }

  function toggleLineVisibility(lineId) {
    var line = getLine(lineId);
    if (!line) return;
    var before = snapshot();
    line.visible = line.visible === false;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
  }

  function moveLegendLine(lineId, to, step) {
    var order = project.routeLegendOrder;
    var from = order.indexOf(lineId);
    if (from < 0 || to === from || to < 0 || to >= order.length) return;
    commitFieldBaseline();
    var before = snapshot();
    order.splice(from, 1);
    order.splice(to, 0, lineId);
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
    // The inspector is rebuilt. Restore keyboard focus to the same line after a button move.
    var row = el.inspector.querySelectorAll(".legend-order-row")[to];
    if (step && row) {
      var button = row.querySelector('[data-step="' + step + '"]:enabled') || row.querySelector("button:enabled");
      if (button) button.focus({ preventScroll: true });
      row.scrollIntoView({ block: "nearest" });
    }
  }

  // Preview the insertion without editing the project until the pointer is released.
  function beginLegendSort(event) {
    var row = event.target.closest(".legend-order-row");
    if (!row || event.button !== 0 || !event.isPrimary || event.target.closest("button")) return;
    if (event.pointerType === "touch" && !event.target.closest(".legend-grip")) return;
    event.preventDefault();
    var list = row.parentElement, scroll = list.closest(".inspector-scroll");
    var rows = Array.from(list.children);
    var from = rows.indexOf(row), to = from;
    var pointerId = event.pointerId, y = event.clientY;
    var start = y - row.getBoundingClientRect().top;
    var height = rows[0].getBoundingClientRect().height;
    var frame = 0, sorting = false;
    function preview() {
      if (!list.isConnected) return;
      var viewport = scroll.getBoundingClientRect();
      var speed = y < viewport.top + 24 ? -7 : y > viewport.bottom - 24 ? 7 : 0;
      var previous = scroll.scrollTop;
      if (speed) scroll.scrollTop += speed;
      var delta = y - start - list.getBoundingClientRect().top - list.clientTop - from * height;
      delta = clamp(delta, -from * height, (rows.length - 1 - from) * height);
      to = from + Math.round(delta / height);
      rows.forEach(function (item, index) {
        var shift = index > from && index <= to ? -height : index < from && index >= to ? height : 0;
        item.style.transform = "translateY(" + (item === row ? delta : shift) + "px)";
      });
      if (previous !== scroll.scrollTop) frame = requestAnimationFrame(preview);
    }
    function move(e) {
      if (e.pointerId !== pointerId) return;
      if (!sorting) {
        if (Math.abs(e.clientY - y) < 3) return;
        row.classList.add("is-sorting");
        sorting = true;
      }
      y = e.clientY;
      cancelAnimationFrame(frame);
      preview();
    }
    function end(e) {
      if (e.pointerId !== pointerId) return;
      cancelAnimationFrame(frame);
      list.removeEventListener("pointermove", move);
      list.removeEventListener("pointerup", end);
      list.removeEventListener("lostpointercapture", end);
      row.classList.remove("is-sorting");
      rows.forEach(function (item) { item.style.removeProperty("transform"); });
      if (e.type === "pointerup" && list.isConnected) moveLegendLine(row.getAttribute("data-line-id"), to);
    }
    list.setPointerCapture(pointerId);
    list.addEventListener("pointermove", move);
    list.addEventListener("pointerup", end);
    list.addEventListener("lostpointercapture", end);
  }

  function moveLineLayer(lineId, direction) {
    var ordered = orderedLinesByLayer();
    var index = -1;
    ordered.forEach(function (line, i) { if (line.id === lineId) index = i; });
    if (index < 0) return;
    var targetIndex = direction === "up" ? index + 1 : index - 1;
    if (targetIndex < 0 || targetIndex >= ordered.length) return;
    var before = snapshot();
    ordered.forEach(function (line, i) { line.layer = i; });
    var targetLayer = ordered[targetIndex].layer;
    ordered[targetIndex].layer = ordered[index].layer;
    ordered[index].layer = targetLayer;
    if (!recordBefore(before)) return;
    renderAllPreserveScroll();
    scheduleSave();
  }

  function deleteStationById(stationId) {
    var station = getStation(stationId);
    if (!station) return;
    var refs = linesForStation(stationId);
    var fallbackLineId = refs.length ? refs[0].id : null;
    var stationName = displayStationName(station);
    var before = snapshot();
    project.stations = project.stations.filter(function (item) { return item.id !== stationId; });
    project.transferLinks = (project.transferLinks || []).filter(function (link) {
      return link.from !== stationId && link.to !== stationId;
    });
    if (ui.transferLinkMode && ui.transferLinkMode.fromId === stationId) ui.transferLinkMode = null;
    project.lines.forEach(function (line) {
      removeStationFromLinePath(line, stationId);
      line.segments = lineSegmentEntries(line).filter(function (segment) {
        return segment.from !== stationId && segment.to !== stationId;
      });
    });
    ui.selection = fallbackLineId && getLine(fallbackLineId) ? { type: "line", id: fallbackLineId } : null;
    if (fallbackLineId) ui.activeLineId = fallbackLineId;
    reconcileUi();
    recordBefore(before);
    ui.fieldBaseline = null;
    renderAll();
    scheduleSave();
    showToast("已删除「" + stationName + "」，可使用撤销恢复。", "info");
  }

  function performDeleteLine(lineId, exclusiveStations) {
    var line = getLine(lineId);
    if (!line) return;
    var name = displayLineName(line);
    var before = snapshot();
    var exclusive = {};
    exclusiveStations.forEach(function (id) { exclusive[id] = true; });
    project.lines = project.lines.filter(function (item) { return item.id !== lineId; });
    project.routeLegendOrder = project.routeLegendOrder.filter(function (id) { return id !== lineId; });
    project.stations = project.stations.filter(function (station) { return !exclusive[station.id]; });
    project.transferLinks = (project.transferLinks || []).filter(function (link) {
      return !exclusive[link.from] && !exclusive[link.to];
    });
    project.lines.forEach(function (item) {
      item.stations = item.stations.filter(function (id) { return !exclusive[id]; });
    });
    if (ui.selection && ui.selection.type === "line" && ui.selection.id === lineId) {
      ui.selection = project.lines[0] ? { type: "line", id: project.lines[0].id } : null;
    }
    if (ui.activeLineId === lineId) {
      ui.activeLineId = project.lines[0] ? project.lines[0].id : null;
    }
    ui.fieldBaseline = null;
    recordBefore(before);
    renderAll();
    scheduleSave();
    showToast("已删除线路「" + name + "」，可使用撤销恢复。", "info");
  }

  function requestDeleteLine() {
    var line = getSelectedLine();
    if (!line) return;
    var exclusive = line.stations.filter(function (id) {
      return linesForStation(id).length === 1 && activeExternalRailways(getStation(id)).length === 0;
    });
    var message = "「" + escapeXml(displayLineName(line)) + "」及其线路样式将被删除。";
    if (exclusive.length) {
      message += " 同时会移除仅属于该线路的 <strong>" + exclusive.length + "</strong> 座车站，接驳其他线路的车站会保留。";
    } else {
      message += " 这条线路上的车站都接驳了其他域内线路或域外铁路，因此都会被保留。";
    }
    message += "<br><br>该操作可以使用撤销恢复。";
    askConfirm({
      title: "删除「" + displayLineName(line) + "」？",
      message: message,
      confirmLabel: "删除线路",
      danger: true
    }).then(function (confirmed) {
      if (confirmed) performDeleteLine(line.id, exclusive);
    });
  }

  function startNewBlankProject() {
    var before = snapshot();
    var nextProject = {
      formatVersion: 2,
      title: "未命名线网",
      subtitle: "QIULU RAILWAY · MASTER PLAN",
      theme: "paper",
      showGrid: true,
      snap: true,
      bilingual: true,
      showTitle: true,
      showStats: true,
      showRouteLegend: true,
      showNotesLegend: true,
      virtualNodes: [],
      textBoxes: [],
      transferLinks: [],
      lines: [],
      stations: []
    };
    project = normaliseProject(nextProject);
    ui.selection = null;
    ui.activeLineId = null;
    ui.tool = "station";
    ui.fieldBaseline = null;
    recordBefore(before);
    renderAll();
    fitView(true);
    scheduleSave();
    closeDrawers();
    showToast("空白线网已创建。单击画布放置第一个车站。", "success", 3600);
  }

  function requestNewBlankProject() {
    closeMenus();
    if (project.stations.length === 0 && project.lines.length === 0) {
      startNewBlankProject();
      return;
    }
    askConfirm({
      title: "开始一张新的空白线网？",
      message: "当前的线路与车站会被替换。在本次编辑会话中，你仍然可以通过撤销找回当前内容。",
      confirmLabel: "新建空白线网",
      danger: true,
      icon: "file"
    }).then(function (confirmed) {
      if (confirmed) startNewBlankProject();
    });
  }

  function loadSampleProject() {
    var before = snapshot();
    project = createSampleProject();
    ui.selection = null;
    ui.activeLineId = project.lines[0].id;
    ui.tool = "select";
    ui.fieldBaseline = null;
    recordBefore(before);
    renderAll();
    fitView(true);
    scheduleSave();
    closeDrawers();
    showToast("西安示例线网已载入。", "success", 3000);
  }

  function requestLoadSample() {
    closeMenus();
    askConfirm({
      title: "载入西安示例线网？",
      message: "当前的线路与车站会被西安地铁示例线网替换。你可以通过撤销找回当前内容。",
      confirmLabel: "载入示例",
      danger: false,
      icon: "train"
    }).then(function (confirmed) {
      if (confirmed) loadSampleProject();
    });
  }

  function focusLegendSettings() {
    var section = el.inspector.querySelector(".legend-settings");
    if (!section) return;
    var scroll = section.closest(".inspector-scroll");
    scroll.scrollTop += section.getBoundingClientRect().top - scroll.getBoundingClientRect().top;
    section.querySelector(".section-label").focus({ preventScroll: true });
  }

  function openProjectSettings(section) {
    ui.selection = null;
    ui.guides = null;
    renderAll();
    if (window.matchMedia("(max-width:1080px)").matches) {
      closeSidebarDrawer();
      openInspectorDrawer();
    }
    if (section === "legend") focusLegendSettings();
    else window.setTimeout(function () { focusInspectorField("project-title"); }, 60);
  }

  function activateLineTool(tool) {
    var line = getSelectedLine() || currentLine();
    if (!line) {
      showToast("请先新建一条线路。", "error");
      return;
    }
    ui.activeLineId = line.id;
    if (!getSelectedLine()) {
      ui.selection = { type: "line", id: line.id };
      renderInspector();
    }
    ui.tool = tool;
    renderChrome();
    if (window.matchMedia("(max-width:1080px)").matches) {
      closeInspectorDrawer();
    }
    showToast(tool === "link" ? "单击已有车站，将它接入「" + displayLineName(line) + "」。" : "单击画布，为「" + displayLineName(line) + "」放置新车站。", "info", 2400);
  }

/* =========================================================
     Field editing
     ========================================================= */

  function ensureFieldBaseline() {
    if (ui.fieldBaseline === null) ui.fieldBaseline = snapshot();
  }

  function commitFieldBaseline() {
    if (ui.fieldBaseline === null) return false;
    var before = ui.fieldBaseline;
    ui.fieldBaseline = null;
    var changed = recordBefore(before);
    if (changed) {
      updateHistoryButtons();
      scheduleSave();
    }
    return changed;
  }

  function applyLiveField(field, input) {
    var line = getSelectedLine();
    var station = getSelectedStation();
    var oldValue;
    var nextValue;
    if (field === "project-title") {
      nextValue = String(input.value || "").slice(0, 80);
      if (project.title === nextValue) return false;
      project.title = nextValue;
      return true;
    }
    if (field === "project-subtitle") {
      nextValue = String(input.value || "").slice(0, 140);
      if (project.subtitle === nextValue) return false;
      project.subtitle = nextValue;
      return true;
    }
    var projectRangeFields = {
      "project-title-font-size": ["titleFontSize", 24, 84],
      "project-subtitle-font-size": ["subtitleFontSize", 7, 28],
      "project-stats-font-size": ["statsFontSize", 10, 40],
      "project-route-font-size": ["routeLegendFontSize", 7, 22],
      "project-note-font-size": ["noteLegendFontSize", 7, 22]
    };
    if (projectRangeFields[field]) {
      var rangeConfig = projectRangeFields[field];
      var rangeValue = Number(input.value);
      if (!Number.isFinite(rangeValue)) return false;
      rangeValue = clamp(Math.round(rangeValue * 10) / 10, rangeConfig[1], rangeConfig[2]);
      if (project[rangeConfig[0]] === rangeValue) return false;
      project[rangeConfig[0]] = rangeValue;
      return true;
    }
    if (field === "project-route-columns") {
      var routeCount = Math.max(1, visibleRouteLines().length);
      var routeColumns = clamp(Math.round(Number(input.value) || 1), 1, routeCount);
      if (project.routeLegendColumns === routeColumns) return false;
      project.routeLegendColumns = routeColumns;
      return true;
    }
    if (field === "project-note-columns") {
      var noteCount = Math.max(1, noteLegendItems().length);
      var noteColumns = clamp(Math.round(Number(input.value) || 1), 1, noteCount);
      if (project.noteLegendColumns === noteColumns) return false;
      project.noteLegendColumns = noteColumns;
      return true;
    }
    var textBox = getSelectedTextBox();
    if (textBox) {
      if (field === "textbox-text") {
        nextValue = String(input.value == null ? "" : input.value).replace(/\r\n/g, "\n").slice(0, 800);
        if (textBox.text === nextValue) return false;
        textBox.text = nextValue;
        return true;
      }
      if (field === "textbox-font-size") {
        var textFontSize = Number(input.value);
        if (!Number.isFinite(textFontSize)) return false;
        textFontSize = clamp(Math.round(textFontSize * 10) / 10, 8, 96);
        if (textBox.fontSize === textFontSize) return false;
        textBox.fontSize = textFontSize;
        return true;
      }
      if (field === "textbox-font") {
        var textFont = String(input.value || "default");
        if (!TEXT_BOX_FONTS[textFont]) return false;
        if (textBoxFontKey(textBox) === textFont) return false;
        textBox.font = textFont;
        return true;
      }
      if (field === "textbox-color" || field === "textbox-color-hex") {
        var textColorValue = field === "textbox-color" ? String(input.value || "").trim().toUpperCase() : normaliseHexColor(input.value);
        if (!isHexColor(textColorValue)) return false;
        if (textBox.color === textColorValue) return false;
        textBox.color = textColorValue;
        return true;
      }
    }
    if (!line && !station) return false;
    if (line) {
      if (field === "line-code") {
        nextValue = String(input.value || "").slice(0, 8);
        if (line.code === nextValue) return false;
        line.code = nextValue;
        return true;
      }
      if (field === "line-name") {
        nextValue = String(input.value || "").slice(0, 40);
        if (line.name === nextValue) return false;
        line.name = nextValue;
        return true;
      }
      if (field === "line-tag-count") {
        var tagCount = Number(input.value);
        if (!Number.isFinite(tagCount)) tagCount = 0;
        tagCount = clamp(Math.round(tagCount), 0, MAX_LINE_TAGS);
        if (lineTagCount(line) === tagCount) return false;
        line.tagCount = tagCount;
        if (!Array.isArray(line.tagOffsets)) line.tagOffsets = [];
        return true;
      }
      if (field === "line-width") {
        var width = Number(input.value);
        if (!Number.isFinite(width)) return false;
        width = Math.round(clamp(width, LINE_MIN_WIDTH, LINE_TYPES[line.type].maxWidth));
        if (line.width === width) return false;
        line.width = width;
        return true;
      }
      if (field === "line-color") {
        nextValue = String(input.value || "").trim();
        if (!isHexColor(nextValue)) return false;
        if (line.color.toUpperCase() === nextValue.toUpperCase()) return false;
        line.color = nextValue;
        return true;
      }
      if (field === "line-color-hex") {
        nextValue = normaliseHexColor(input.value);
        if (!nextValue) return false;
        if (line.color.toUpperCase() === nextValue) return false;
        line.color = nextValue;
        return true;
      }
    }
    if (station) {
      if (field === "external-rail-code" || field === "external-rail-color" || field === "external-rail-color-hex") {
        var externalId = input.getAttribute("data-external-id");
        var externalRail = stationExternalRailways(station).find(function (rail) { return rail.id === externalId; });
        if (!externalRail) return false;
        if (field === "external-rail-code") {
          nextValue = String(input.value || "").slice(0, 12);
          if (externalRail.code === nextValue) return false;
          externalRail.code = nextValue;
          return true;
        }
        nextValue = field === "external-rail-color" ? String(input.value || "").trim().toUpperCase() : normaliseHexColor(input.value);
        if (!isHexColor(nextValue)) return false;
        if (String(externalRail.color).toUpperCase() === nextValue) return false;
        externalRail.color = nextValue;
        return true;
      }
      if (field === "station-name") {
        nextValue = String(input.value || "").slice(0, 48);
        if (station.name === nextValue) return false;
        station.name = nextValue;
        return true;
      }
      if (field === "station-en") {
        nextValue = String(input.value || "").slice(0, 72);
        if (station.en === nextValue) return false;
        station.en = nextValue;
        return true;
      }
      if (field === "station-district") {
        nextValue = String(input.value || "").slice(0, 32);
        if (station.district === nextValue) return false;
        station.district = nextValue;
        if (!nextValue.trim()) station.districtOffset = null;
        return true;
      }
      if (field === "station-x" || field === "station-y") {
        var raw = String(input.value || "").trim();
        if (raw === "") return false;
        var number = Number(raw);
        if (!Number.isFinite(number)) return false;
        number = Math.round(clamp(number, WORLD_MIN + 16, WORLD_MAX - 16));
        oldValue = field === "station-x" ? station.x : station.y;
        if (oldValue === number) return false;
        if (field === "station-x") station.x = number;
        else station.y = number;
        return true;
      }
    }
    return false;
  }

  function syncInspectorAfterLive(field) {
    if (!el.inspector) return;
    var line = getSelectedLine();
    var station = getSelectedStation();
    var title = el.inspector.querySelector(".inspector-title");
    if (title) {
      if (line) title.textContent = displayLineName(line);
      if (station) title.textContent = displayStationName(station);
    }
    if (line && (field === "line-color" || field === "line-color-hex")) {
      var swatch = el.inspector.querySelector(".inspector-swatch");
      if (swatch) swatch.style.background = line.color;
      Array.prototype.forEach.call(el.inspector.querySelectorAll('[data-action="set-line-color"]'), function (button) {
        var selected = button.getAttribute("data-color").toUpperCase() === line.color.toUpperCase();
        button.classList.toggle("is-selected", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
    }
    if (line && field === "line-width") {
      var widthValue = el.inspector.querySelector(".range-value");
      if (widthValue) widthValue.textContent = line.width;
      var widthRange = el.inspector.querySelector('[data-field="line-width"]');
      if (widthRange) widthRange.style.setProperty("--range-progress", lineWidthPercent(line) + "%");
    }
    if (station && (field === "station-x" || field === "station-y")) {
      var xInput = el.inspector.querySelector('[data-field="station-x"]');
      var yInput = el.inspector.querySelector('[data-field="station-y"]');
      if (xInput && document.activeElement !== xInput) xInput.value = station.x;
      if (yInput && document.activeElement !== yInput) yInput.value = station.y;
    }
    if (line && (field === "line-name" || field === "line-code")) {
      var sub = el.inspector.querySelector(".inspector-subtitle");
      var liveUniformStyle = lineUniformIntervalStyle(line);
      if (sub) sub.textContent = line.stations.length + " 座车站 · " + (line.visible === false ? "已隐藏" : (liveUniformStyle ? LINE_STYLES[liveUniformStyle] : "混合走线")) + (line.loop ? " · 环线" : "") + (lineHasUnopenedElements(line) ? " · 含未开通" : "");
    }
    if (station && (field === "station-name" || field === "external-rail-code")) {
      var stationSub = el.inspector.querySelector(".inspector-subtitle");
      if (stationSub) stationSub.textContent = stationInspectorSubtitle(station, linesForStation(station.id));
    }
    var liveTextBox = getSelectedTextBox();
    if (liveTextBox) {
      var boxTitleEl = el.inspector.querySelector(".inspector-title");
      if (boxTitleEl) {
        var boxTitle = String(liveTextBox.text || "").split("\n")[0].trim() || "文本框";
        boxTitleEl.textContent = boxTitle.length > 18 ? boxTitle.slice(0, 18) + "…" : boxTitle;
      }
      var boxSubtitleEl = el.inspector.querySelector(".inspector-subtitle");
      if (boxSubtitleEl) {
        boxSubtitleEl.textContent = "自由标注 · 字号 " + formatNumber(textBoxMetrics(liveTextBox).fontSize) + " · " + TEXT_BOX_FONTS[textBoxFontKey(liveTextBox)].label + " · 导出时保留";
        var liveColorValue = document.querySelector(".textbox-color-value");
        if (liveColorValue) liveColorValue.textContent = textBoxTextColor(liveTextBox, getTheme());
      }
    }
    var rangeInput = el.inspector.querySelector('[data-field="' + field + '"]');
    var rangeValueLabel = el.inspector.querySelector('[data-range-value="' + field + '"]');
    if (rangeInput && rangeValueLabel && rangeInput.type === "range") {
      var currentRangeValue = Number(rangeInput.value);
      if (Number.isFinite(currentRangeValue)) {
        rangeValueLabel.textContent = formatNumber(currentRangeValue);
        var rangeMin = Number(rangeInput.min);
        var rangeMax = Number(rangeInput.max);
        var rangeProgress = rangeMax > rangeMin ? Math.round(((currentRangeValue - rangeMin) / (rangeMax - rangeMin)) * 100) : 0;
        rangeInput.style.setProperty("--range-progress", rangeProgress + "%");
      }
    }
  }

  function handleFieldInput(event) {
    var target = event.target;
    var field = target && target.getAttribute ? target.getAttribute("data-field") : null;
    if (!field) return;
    if (target.type === "checkbox" || target.type === "radio" || target.tagName === "SELECT") return;
    var autoStation = getSelectedStation();
    var previousName = autoStation ? autoStation.name : "";
    var previousAutoEnglish = autoStation ? autoEnglishName(previousName) : "";
    var shouldAutoEnglish = Boolean(autoStation && field === "station-name" && (autoStation.en === "" || autoStation.en === previousAutoEnglish));
    ensureFieldBaseline();
    if (!applyLiveField(field, target)) return;
    if (shouldAutoEnglish) {
      var generatedEnglish = autoEnglishName(autoStation.name);
      if (autoStation.en !== generatedEnglish) {
        autoStation.en = generatedEnglish;
        var enInput = el.inspector ? el.inspector.querySelector('[data-field="station-en"]') : null;
        if (enInput && document.activeElement !== enInput) enInput.value = generatedEnglish;
      }
    }
    renderMap();
    renderLineList();
    renderChrome();
    syncInspectorAfterLive(field);
    syncColorEditors(field);
    scheduleSave();
  }

  function handleFieldChange(event) {
    var target = event.target;
    if (target && target.classList && target.classList.contains("interval-style-select")) {
      setLineIntervalStyle(target.getAttribute("data-from-key"), target.getAttribute("data-to-key"), target.value);
      return;
    }
    var field = target && target.getAttribute ? target.getAttribute("data-field") : null;
    if (!field) return;

    if (field === "line-type") {
      setLineType(target.value);
      return;
    }

    if (field === "line-through-start" || field === "line-through-end") {
      setLineThroughService(field === "line-through-start" ? "start" : "end", target.value);
      return;
    }

    if (field === "line-tag-count") {
      var tagCountLine = getSelectedLine();
      if (tagCountLine) target.value = lineTagCount(tagCountLine);
      return;
    }

    if (target.type === "checkbox") {
      ensureFieldBaseline();
      var changed = false;
      var toggleMap = {
        "project-bilingual": "bilingual",
        "project-title-visible": "showTitle",
        "project-stats-visible": "showStats",
        "project-route-legend-visible": "showRouteLegend",
        "project-notes-legend-visible": "showNotesLegend",
        "project-grid-visible": "showGrid",
        "project-snap": "snap"
      };
      var stationToggleMap = {
        "station-unopened": "unopened",
        "station-passing": "passing",
        "station-visible": "visible"
      };
      if (toggleMap[field]) {
        var prop = toggleMap[field];
        if (project[prop] !== target.checked) {
          project[prop] = target.checked;
          changed = true;
        }
      } else if (field === "line-visible") {
        var line = getSelectedLine();
        if (line && line.visible !== target.checked) {
          line.visible = target.checked;
          changed = true;
        }
      } else if (field === "line-loop") {
        var line = getSelectedLine();
        if (line && (line.stations.length >= 3 || line.loop === true) && line.loop !== target.checked) {
          line.loop = target.checked;
          changed = true;
        }
      } else if (field === "station-membership") {
        var station = getSelectedStation();
        var memberLine = getLine(target.getAttribute("data-line-id"));
        if (station && memberLine) {
          var included = memberLine.stations.indexOf(station.id) !== -1;
          if (target.checked && !included) {
            appendStationToLine(memberLine, station.id);
            ui.activeLineId = memberLine.id;
            changed = true;
          } else if (!target.checked && included) {
            removeStationFromLinePath(memberLine, station.id);
            memberLine.segments = lineSegmentEntries(memberLine).filter(function (segment) {
              return segment.from !== station.id && segment.to !== station.id;
            });
            var remaining = linesForStation(station.id);
            if (remaining.length) ui.activeLineId = remaining[0].id;
            changed = true;
          }
        }
      } else if (stationToggleMap[field]) {
        var station = getSelectedStation();
        var stationProp = stationToggleMap[field];
        if (station && station[stationProp] !== target.checked) {
          station[stationProp] = target.checked;
          changed = true;
        }
      }
      commitFieldBaseline();
      if (!changed) return;
      if (field === "station-membership" || field === "line-visible" || field === "line-loop" || stationToggleMap[field]) {
        renderAllPreserveScroll();
      } else {
        renderMap();
        renderChrome();
      }
      scheduleSave();
      return;
    }

    ensureFieldBaseline();
    var liveChanged = applyLiveField(field, target);
    if (field === "station-x" && getSelectedStation()) target.value = getSelectedStation().x;
    if (field === "station-y" && getSelectedStation()) target.value = getSelectedStation().y;
    if (liveChanged) {
      renderMap();
      renderLineList();
      renderChrome();
      syncInspectorAfterLive(field);
    }
    commitFieldBaseline();
    scheduleSave();
  }

  function syncColorEditors(field) {
    if (!el.inspector) return;
    function setInput(input, value) {
      if (input && document.activeElement !== input) input.value = value;
    }
    function selectPreset(root, selector, extra, current) {
      Array.prototype.forEach.call(root.querySelectorAll(selector), function (button) {
        var selected = String(button.getAttribute("data-color") || "").toUpperCase() === String(current || "").toUpperCase();
        if (extra && button.getAttribute(extra.name) !== extra.value) return;
        button.classList.toggle("is-selected", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
    }
    if (field === "line-color" || field === "line-color-hex") {
      var line = getSelectedLine();
      if (!line) return;
      setInput(el.inspector.querySelector('[data-field="line-color"]'), line.color);
      setInput(el.inspector.querySelector('[data-field="line-color-hex"]'), String(line.color).toUpperCase());
      selectPreset(el.inspector, '[data-action="set-line-color"]', null, line.color);
      var lineSwatch = el.inspector.querySelector(".inspector-swatch");
      if (lineSwatch) lineSwatch.style.background = line.color;
    }
    if (field === "textbox-color" || field === "textbox-color-hex") {
      var box = getSelectedTextBox();
      if (!box) return;
      var currentTextColor = textBoxTextColor(box, getTheme());
      setInput(el.inspector.querySelector('[data-field="textbox-color"]'), currentTextColor);
      setInput(el.inspector.querySelector('[data-field="textbox-color-hex"]'), String(currentTextColor).toUpperCase());
      selectPreset(el.inspector, '[data-action="set-textbox-color"]', null, currentTextColor);
      var textSwatch = el.inspector.querySelector(".inspector-swatch");
      if (textSwatch) textSwatch.style.background = currentTextColor;
    }
    if (field === "external-rail-color" || field === "external-rail-color-hex") {
      var station = getSelectedStation();
      if (!station) return;
      stationExternalRailways(station).forEach(function (rail) {
        setInput(el.inspector.querySelector('[data-field="external-rail-color"][data-external-id="' + rail.id + '"]'), rail.color);
        setInput(el.inspector.querySelector('[data-field="external-rail-color-hex"][data-external-id="' + rail.id + '"]'), String(rail.color).toUpperCase());
        selectPreset(el.inspector, '[data-action="set-external-rail-color"]', { name: "data-external-id", value: rail.id }, rail.color);
      });
    }
  }

  function handleFieldFocusOut(event) {
    var target = event.target;
    if (!target || !target.getAttribute || !target.getAttribute("data-field")) return;
    if (target.classList && target.classList.contains("color-hex-input")) {
      var normalized = normaliseHexColor(target.value);
      if (normalized) {
        target.value = normalized;
        syncColorEditors(target.getAttribute("data-field"));
      } else {
        syncColorEditors(target.getAttribute("data-field"));
      }
    }
    commitFieldBaseline();
  }

  /* =========================================================
     Station creation and connection
     ========================================================= */

  function clientToWorld(clientX, clientY) {
    var rect = el.workspace.getBoundingClientRect();
    var offset = projectContentOffset();
    return {
      x: (clientX - rect.left - ui.view.tx) / ui.view.scale - offset.x,
      y: (clientY - rect.top - ui.view.ty) / ui.view.scale - offset.y
    };
  }

  function insideArtboard(x, y) {
    return Number.isFinite(x) && Number.isFinite(y) &&
      x >= WORLD_MIN + 8 && x <= WORLD_MAX - 8 && y >= WORLD_MIN + 8 && y <= WORLD_MAX - 8;
  }

  function findNearbyStation(x, y, excludeId) {
    var best = null;
    var bestDistance = 26;
    project.stations.forEach(function (station) {
      if (station.id === excludeId) return;
      var distance = Math.hypot(station.x - x, station.y - y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = station;
      }
    });
    return best;
  }

  function addStationAt(x, y) {
    if (!insideArtboard(x, y)) {
      showToast("超出可绘制范围，无法放置车站。", "error");
      return;
    }
    var snapX = project.snap ? Math.round(x / 10) * 10 : Math.round(x);
    var snapY = project.snap ? Math.round(y / 10) * 10 : Math.round(y);
    snapX = clamp(snapX, WORLD_MIN + 18, WORLD_MAX - 18);
    snapY = clamp(snapY, WORLD_MIN + 18, WORLD_MAX - 18);
    var nearby = findNearbyStation(snapX, snapY, null);
    if (nearby) {
      selectStation(nearby.id);
      showToast("附近已有车站「" + displayStationName(nearby) + "」。使用「连站」工具可将它接入当前线路。", "info");
      return;
    }
    var before = snapshot();
    var active = currentLine();
    var createdLine = false;
    if (!active) {
      active = ensureActiveLine();
      createdLine = true;
    }
    if (active.visible === false) active.visible = true;
    var stationName = "新车站";
    var suffix = 2;
    while (project.stations.some(function (station) { return station.name === stationName; })) {
      stationName = "新车站 " + suffix;
      suffix += 1;
    }
    var station = {
      id: uid("station"),
      name: stationName,
      en: "",
      x: snapX,
      y: snapY,
      label: "auto",
      labelAlign: "auto",
      labelDx: 0,
      labelDy: 0,
      icons: [],
      iconOffsets: {},
      iconMerge: "separate",
      railIconStyle: null,
      externalRailways: [],
      district: "",
      districtOffset: null,
      unopened: false,
      passing: false,
      passingOffset: null,
      visible: true
    };
    project.stations.push(station);
    appendStationToLine(active, station.id);
    ui.activeLineId = active.id;
    ui.selection = { type: "station", id: station.id };
    recordBefore(before);
    renderAll();
    scheduleSave();
    if (createdLine) {
      showToast("已创建「" + displayLineName(active) + "」并放置首站。继续单击画布即可延伸线路。", "success", 3200);
    }
  }

  function addStationFromEvent(event) {
    var world = clientToWorld(event.clientX, event.clientY);
    addStationAt(world.x, world.y);
  }

  function pointToSegmentDistance(px, py, from, to) {
    var dx = to.x - from.x;
    var dy = to.y - from.y;
    var lengthSquared = dx * dx + dy * dy;
    if (!lengthSquared) return Math.hypot(px - from.x, py - from.y);
    var t = clamp(((px - from.x) * dx + (py - from.y) * dy) / lengthSquared, 0, 1);
    return Math.hypot(px - (from.x + t * dx), py - (from.y + t * dy));
  }

  function nearestLineInsertionIndex(line, x, y) {
    ensureLineNodes(line);
    var nodes = line.nodes;
    if (nodes.length < 2) return nodes.length;
    var points = lineAllPoints(line);
    if (points.length !== nodes.length) return nodes.length;
    var bestDistance = Infinity;
    var bestIndex = nodes.length;
    for (var i = 0; i < points.length - 1; i += 1) {
      var distance = pointToSegmentDistance(x, y, points[i], points[i + 1]);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = i + 1;
      }
    }
    if (line.loop && points.length > 2) {
      var closingDistance = pointToSegmentDistance(x, y, points[points.length - 1], points[0]);
      if (closingDistance < bestDistance) bestIndex = nodes.length;
    }
    return bestIndex;
  }

  function attachVirtualToLine(line, node) {
    if (!line || !node || lineContainsVirtual(line, node.id)) return false;
    ensureLineNodes(line);
    var insertionIndex = nearestLineInsertionIndex(line, node.x, node.y);
    line.nodes.splice(insertionIndex, 0, { type: "virtual", id: node.id });
    syncLineStationsFromNodes(line);
    return true;
  }

  function addVirtualNodeAt(x, y, options) {
    if ((project.virtualNodes || []).length >= MAX_VIRTUAL_NODES) {
      showToast("虚拟节点数量已达到上限（" + MAX_VIRTUAL_NODES + "）。", "error");
      return;
    }
    if (!insideArtboard(x, y)) {
      showToast("超出可绘制范围，无法放置虚拟节点。", "error");
      return;
    }
    var snapX = project.snap ? Math.round(x / 10) * 10 : Math.round(x);
    var snapY = project.snap ? Math.round(y / 10) * 10 : Math.round(y);
    snapX = clamp(snapX, WORLD_MIN + 18, WORLD_MAX - 18);
    snapY = clamp(snapY, WORLD_MIN + 18, WORLD_MAX - 18);
    var before = snapshot();
    var node = { id: uid("virtual"), x: snapX, y: snapY };
    project.virtualNodes.push(node);
    var targetLine = options && options.lineId ? getLine(options.lineId) : null;
    var attached = targetLine ? attachVirtualToLine(targetLine, node) : false;
    ui.selection = { type: "virtual", id: node.id };
    if (targetLine) ui.activeLineId = targetLine.id;
    if (!recordBefore(before)) return;
    renderAllPreserveScroll();
    scheduleSave();
    if (attached) {
      showToast("已在线路上添加虚拟节点，拖动菱形即可调整走线。导出时不会显示。", "success");
    } else {
      showToast("已添加虚拟节点。使用「连站」工具或属性面板可接入线路；导出时不会显示。", "success");
    }
  }

  function linkVirtualToLine(nodeId) {
    var node = getVirtualNode(nodeId);
    if (!node) return;
    var line = getSelectedLine() || getLine(ui.activeLineId);
    if (!line) {
      showToast("请先选择一条线路，再接入虚拟节点。", "info");
      return;
    }
    if (lineContainsVirtual(line, node.id)) {
      showToast("这个虚拟节点已经接入「" + displayLineName(line) + "」。", "info");
      return;
    }
    var before = snapshot();
    if (!attachVirtualToLine(line, node)) return;
    ui.activeLineId = line.id;
    ui.selection = { type: "virtual", id: node.id };
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
    showToast("已将虚拟节点接入「" + displayLineName(line) + "」。", "success");
  }

  function unlinkVirtualFromLine(nodeId, lineId) {
    var node = getVirtualNode(nodeId);
    var line = getLine(lineId);
    if (!node || !line || !lineContainsVirtual(line, node.id)) return;
    var before = snapshot();
    line.nodes = lineNodeEntries(line).filter(function (entry) {
      return !(entry.type === "virtual" && entry.id === node.id);
    });
    syncLineStationsFromNodes(line);
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
    showToast("已从「" + displayLineName(line) + "」移除虚拟节点，节点本身仍保留。", "info");
  }

  function addTextBoxAt(x, y) {
    if ((project.textBoxes || []).length >= MAX_TEXT_BOXES) {
      showToast("文本框数量已达到上限（" + MAX_TEXT_BOXES + "）。", "error");
      return;
    }
    if (!insideArtboard(x, y)) {
      showToast("超出可绘制范围，无法放置文本框。", "error");
      return;
    }
    var box = { id: uid("text"), text: "文本", x: x, y: y, fontSize: 20, font: "default", color: null };
    var metrics = textBoxMetrics(box);
    box.x = clamp(x, WORLD_MIN + 8, WORLD_MAX - 8 - metrics.width);
    box.y = clamp(y, WORLD_MIN + 8, WORLD_MAX - 8 - metrics.height);
    box.x = Math.round(box.x * 10) / 10;
    box.y = Math.round(box.y * 10) / 10;
    var before = snapshot();
    project.textBoxes.push(box);
    ui.selection = { type: "textbox", id: box.id };
    ui.guides = null;
    if (!recordBefore(before)) return;
    renderAllPreserveScroll();
    scheduleSave();
    if (window.matchMedia("(max-width:1080px)").matches) openInspectorDrawer();
    window.setTimeout(function () { focusInspectorField("textbox-text"); }, 90);
    showToast("已添加文本框，可直接输入文字或拖动摆放。", "success");
  }

  function deleteTextBoxById(boxId) {
    var box = getTextBox(boxId);
    if (!box) return;
    var before = snapshot();
    project.textBoxes = (project.textBoxes || []).filter(function (item) { return item.id !== box.id; });
    if (ui.selection && ui.selection.type === "textbox" && ui.selection.id === box.id) ui.selection = null;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
    showToast("已删除文本框，可使用撤销恢复。", "info");
  }

  function clampTextBoxPosition(box, x, y) {
    var metrics = textBoxMetrics(box);
    var minX = WORLD_MIN + 8;
    var maxX = WORLD_MAX - 8 - metrics.width;
    var minY = WORLD_MIN + 8;
    var maxY = WORLD_MAX - 8 - metrics.height;
    if (minX > maxX) minX = maxX = (minX + maxX) / 2;
    if (minY > maxY) minY = maxY = (minY + maxY) / 2;
    return {
      x: Math.round(clamp(x, minX, maxX) * 10) / 10,
      y: Math.round(clamp(y, minY, maxY) * 10) / 10
    };
  }

  function beginTextBoxDrag(event, box) {
    event.preventDefault();
    commitFieldBaseline();
    selectTextBox(box.id);
    var world = clientToWorld(event.clientX, event.clientY);
    var drag = {
      type: "textbox",
      pointerId: event.pointerId,
      boxId: box.id,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: world.x - box.x,
      offsetY: world.y - box.y,
      before: snapshot(),
      moved: false
    };
    ui.drag = drag;
    ui.guides = null;
    try { el.mapSvg.setPointerCapture(event.pointerId); } catch (error) {}
    el.workspace.classList.add("is-dragging");
  }

  function deleteVirtualNodeById(nodeId) {
    var node = getVirtualNode(nodeId);
    if (!node) return;
    var connectedLine = project.lines.find(function (line) { return lineContainsVirtual(line, node.id); }) || null;
    var before = snapshot();
    project.virtualNodes = (project.virtualNodes || []).filter(function (item) { return item.id !== node.id; });
    project.lines.forEach(function (line) {
      if (!lineContainsVirtual(line, node.id)) return;
      line.nodes = lineNodeEntries(line).filter(function (entry) {
        return !(entry.type === "virtual" && entry.id === node.id);
      });
      syncLineStationsFromNodes(line);
    });
    ui.selection = connectedLine ? { type: "line", id: connectedLine.id } : null;
    if (connectedLine) ui.activeLineId = connectedLine.id;
    recordBefore(before);
    renderAllPreserveScroll();
    scheduleSave();
    showToast("已删除虚拟节点，可使用撤销恢复。", "info");
  }

  function linkStationToLine(station) {
    var line = currentLine();
    if (!line) {
      showToast("请先新建一条线路，再接入已有车站。", "error");
      return;
    }
    if (line.stations.indexOf(station.id) !== -1) {
      showToast("「" + displayStationName(station) + "」已经在 " + displayLineName(line) + " 上了。", "info");
      return;
    }
    var before = snapshot();
    appendStationToLine(line, station.id);
    ui.activeLineId = line.id;
    ui.selection = { type: "line", id: line.id };
    recordBefore(before);
    renderAll();
    scheduleSave();
    showToast("已将「" + displayStationName(station) + "」接入 " + displayLineName(line) + "。", "success");
  }

  function snapDraggedPosition(rawX, rawY, stationId) {
    var x = rawX;
    var y = rawY;
    var guideX = null;
    var guideY = null;
    if (project.snap) {
      x = Math.round(x / 10) * 10;
      y = Math.round(y / 10) * 10;
      var threshold = Math.max(3, 9 / ui.view.scale);
      var closestX = null;
      var closestY = null;
      var bestX = threshold + 0.001;
      var bestY = threshold + 0.001;
      project.stations.forEach(function (other) {
        if (other.id === stationId) return;
        var dx = Math.abs(other.x - x);
        var dy = Math.abs(other.y - y);
        if (dx < bestX) { bestX = dx; closestX = other.x; }
        if (dy < bestY) { bestY = dy; closestY = other.y; }
      });
      if (closestX !== null) {
        x = closestX;
        guideX = closestX;
      }
      if (closestY !== null) {
        y = closestY;
        guideY = closestY;
      }
    }
    x = clamp(x, WORLD_MIN + 18, WORLD_MAX - 18);
    y = clamp(y, WORLD_MIN + 18, WORLD_MAX - 18);
    return {
      x: x,
      y: y,
      guides: guideX !== null || guideY !== null ? {
        x: guideX !== null ? [guideX] : [],
        y: guideY !== null ? [guideY] : []
      } : null
    };
  }

  function updateStationFieldsDuringDrag(station) {
    if (!el.inspector) return;
    var xInput = el.inspector.querySelector('[data-field="station-x"]');
    var yInput = el.inspector.querySelector('[data-field="station-y"]');
    if (xInput && document.activeElement !== xInput) xInput.value = station.x;
    if (yInput && document.activeElement !== yInput) yInput.value = station.y;
    if (el.statusText) {
      el.statusText.textContent = "移动中 · X " + Math.round(station.x) + " / Y " + Math.round(station.y);
    }
  }

  /* =========================================================
     Canvas pointer interaction
     ========================================================= */

  function beginPan(event, deselectOnTap) {
    event.preventDefault();
    var drag = {
      type: "pan",
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startTx: ui.view.tx,
      startTy: ui.view.ty,
      moved: false,
      deselectOnTap: Boolean(deselectOnTap)
    };
    ui.drag = drag;
    try { el.mapSvg.setPointerCapture(event.pointerId); } catch (error) {}
    el.workspace.classList.add("is-panning");
  }

  function clampComponentOffset(bbox, baseX, baseY, offsetX, offsetY) {
    var margin = 8;
    var minX = WORLD_MIN + margin - (baseX + bbox.x);
    var maxX = WORLD_MAX - margin - (baseX + bbox.x + bbox.width);
    var minY = WORLD_MIN + margin - (baseY + bbox.y);
    var maxY = WORLD_MAX - margin - (baseY + bbox.y + bbox.height);
    if (minX > maxX) minX = maxX = (minX + maxX) / 2;
    if (minY > maxY) minY = maxY = (minY + maxY) / 2;
    return {
      x: clamp(offsetX, minX, maxX),
      y: clamp(offsetY, minY, maxY)
    };
  }

  function beginComponentDrag(event, componentEl) {
    event.preventDefault();
    commitFieldBaseline();
    var componentType = componentEl.getAttribute("data-map-component");
    var componentFields = {
      title: "titleOffset",
      stats: "statsOffset",
      routeLegend: "routeLegendOffset",
      notesLegend: "notesLegendOffset"
    };
    var field = componentFields[componentType] || "";
    if (!field) return;
    var bbox;
    try { bbox = componentEl.getBBox(); } catch (error) { return; }
    if (!bbox || !Number.isFinite(bbox.width) || !Number.isFinite(bbox.height)) return;
    var offset = componentOffset(field);
    var baseX = 0;
    var baseY = 0;
    try {
      var transformList = componentEl.transform && componentEl.transform.baseVal;
      var matrix = transformList && transformList.numberOfItems ? transformList.consolidate().matrix : null;
      if (matrix) {
        baseX = matrix.e - offset.x;
        baseY = matrix.f - offset.y;
      }
    } catch (error) {
      baseX = 0;
      baseY = 0;
    }
    var drag = {
      type: "map-component",
      pointerId: event.pointerId,
      componentType: componentType,
      field: field,
      startX: event.clientX,
      startY: event.clientY,
      startOffsetX: offset.x,
      startOffsetY: offset.y,
      bbox: { x: bbox.x, y: bbox.y, width: bbox.width, height: bbox.height },
      baseX: baseX,
      baseY: baseY,
      before: snapshot(),
      moved: false
    };
    ui.drag = drag;
    ui.guides = null;
    try { el.mapSvg.setPointerCapture(event.pointerId); } catch (error) {}
    el.workspace.classList.add("is-dragging", "is-component-dragging");
  }

  function beginStationIconDrag(event, station, iconKey, badgeEl) {
    event.preventDefault();
    commitFieldBaseline();
    var startCenterX = Number(badgeEl.getAttribute("data-icon-center-x"));
    var startCenterY = Number(badgeEl.getAttribute("data-icon-center-y"));
    if (!Number.isFinite(startCenterX) || !Number.isFinite(startCenterY)) return;
    var wasSelected = ui.selection && ui.selection.type === "station" && ui.selection.id === station.id;
    if (!wasSelected) {
      selectStation(station.id);
    } else {
      var refs = linesForStation(station.id);
      if (refs.length) ui.activeLineId = refs[0].id;
      renderLineList();
      renderChrome();
    }
    var drag = {
      type: "station-icon",
      pointerId: event.pointerId,
      stationId: station.id,
      iconKey: iconKey,
      startX: event.clientX,
      startY: event.clientY,
      startCenterX: startCenterX,
      startCenterY: startCenterY,
      before: snapshot(),
      moved: false
    };
    ui.drag = drag;
    ui.guides = null;
    try { el.mapSvg.setPointerCapture(event.pointerId); } catch (error) {}
    el.workspace.classList.add("is-dragging", "is-station-icon-dragging");
  }

  function beginDistrictBadgeDrag(event, station, badgeEl) {
    event.preventDefault();
    commitFieldBaseline();
    var startCenterX = Number(badgeEl.getAttribute("data-district-center-x"));
    var startCenterY = Number(badgeEl.getAttribute("data-district-center-y"));
    var metrics = stationDistrictMetrics(station);
    if (!metrics || !Number.isFinite(startCenterX) || !Number.isFinite(startCenterY)) return;
    var wasSelected = ui.selection && ui.selection.type === "station" && ui.selection.id === station.id;
    if (!wasSelected) {
      selectStation(station.id);
    } else {
      var refs = linesForStation(station.id);
      if (refs.length) ui.activeLineId = refs[0].id;
      renderLineList();
      renderChrome();
    }
    var drag = {
      type: "district-badge",
      pointerId: event.pointerId,
      stationId: station.id,
      startX: event.clientX,
      startY: event.clientY,
      startCenterX: startCenterX,
      startCenterY: startCenterY,
      before: snapshot(),
      moved: false
    };
    ui.drag = drag;
    ui.guides = null;
    try { el.mapSvg.setPointerCapture(event.pointerId); } catch (error) {}
    el.workspace.classList.add("is-dragging", "is-district-badge-dragging");
  }

  function beginLineTagDrag(event, line, tagEl, tagIndex) {
    event.preventDefault();
    commitFieldBaseline();
    var startCenterX = Number(tagEl.getAttribute("data-tag-center-x"));
    var startCenterY = Number(tagEl.getAttribute("data-tag-center-y"));
    var width = Number(tagEl.getAttribute("data-tag-width"));
    var height = Number(tagEl.getAttribute("data-tag-height"));
    if (!Number.isFinite(startCenterX) || !Number.isFinite(startCenterY) || !Number.isFinite(width) || !Number.isFinite(height)) return;
    var anchors = lineTagAnchors(line, lineTagCount(line));
    var anchor = anchors[tagIndex];
    if (!anchor) return;
    var wasSelected = ui.selection && ui.selection.type === "line" && ui.selection.id === line.id;
    if (!wasSelected) {
      selectLine(line.id);
    } else {
      ui.activeLineId = line.id;
      renderLineList();
      renderChrome();
    }
    var drag = {
      type: "line-tag",
      pointerId: event.pointerId,
      lineId: line.id,
      tagIndex: tagIndex,
      startX: event.clientX,
      startY: event.clientY,
      startCenterX: startCenterX,
      startCenterY: startCenterY,
      width: width,
      height: height,
      before: snapshot(),
      moved: false
    };
    ui.drag = drag;
    ui.guides = null;
    try { el.mapSvg.setPointerCapture(event.pointerId); } catch (error) {}
    el.workspace.classList.add("is-dragging", "is-line-tag-dragging");
  }

  function beginLabelDrag(event, station, labelEl) {
    event.preventDefault();
    commitFieldBaseline();
    var startLabelX = Number(labelEl.getAttribute("data-label-center-x"));
    var startLabelY = Number(labelEl.getAttribute("data-label-center-y"));
    if (!Number.isFinite(startLabelX) || !Number.isFinite(startLabelY)) return;
    var wasSelected = ui.selection && ui.selection.type === "station" && ui.selection.id === station.id;
    if (!wasSelected) {
      selectStation(station.id);
    } else {
      var refs = linesForStation(station.id);
      if (refs.length) ui.activeLineId = refs[0].id;
      renderLineList();
      renderChrome();
    }
    var drag = {
      type: "label",
      pointerId: event.pointerId,
      stationId: station.id,
      startX: event.clientX,
      startY: event.clientY,
      startLabelX: startLabelX,
      startLabelY: startLabelY,
      before: snapshot(),
      moved: false
    };
    ui.drag = drag;
    ui.guides = null;
    try { el.mapSvg.setPointerCapture(event.pointerId); } catch (error) {}
    el.workspace.classList.add("is-dragging", "is-label-dragging");
  }

  function beginPassingLabelDrag(event, station, labelEl) {
    event.preventDefault();
    var offset;
    if (station.passingOffset) {
      offset = clampPassingLabelOffset(station, station.passingOffset);
    } else {
      try {
        var point = labelEl.getStartPositionOfChar(0).matrixTransform(labelEl.getScreenCTM());
        var world = clientToWorld(point.x, point.y);
        offset = { x: world.x - station.x, y: world.y - station.y };
      } catch (error) {
        var bounds = labelEl.getBoundingClientRect();
        var worldLeft = clientToWorld(bounds.left, bounds.top).x;
        var labelGroup = labelEl.closest(".station-label");
        offset = { x: worldLeft - station.x, y: Number(labelGroup.getAttribute("data-label-center-y")) - 1 };
      }
    }
    if (!Number.isFinite(offset.x) || !Number.isFinite(offset.y)) return;
    if (getSelectedStation() !== station) selectStation(station.id);
    ui.guides = null;
    ui.drag = {
      type: "passing-label",
      pointerId: event.pointerId,
      stationId: station.id,
      startX: event.clientX,
      startY: event.clientY,
      startOffset: offset,
      before: snapshot(),
      moved: false
    };
    try { el.mapSvg.setPointerCapture(event.pointerId); } catch (error) {}
    el.workspace.classList.add("is-dragging");
  }

  function beginVirtualNodeDrag(event, node) {
    event.preventDefault();
    commitFieldBaseline();
    selectVirtualNode(node.id);
    var world = clientToWorld(event.clientX, event.clientY);
    var drag = {
      type: "virtual",
      pointerId: event.pointerId,
      nodeId: node.id,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: world.x - node.x,
      offsetY: world.y - node.y,
      before: snapshot(),
      moved: false
    };
    ui.drag = drag;
    ui.guides = null;
    try { el.mapSvg.setPointerCapture(event.pointerId); } catch (error) {}
    el.workspace.classList.add("is-dragging");
  }

  function beginStationDrag(event, station) {
    event.preventDefault();
    commitFieldBaseline();
    var wasSelected = ui.selection && ui.selection.type === "station" && ui.selection.id === station.id;
    if (!wasSelected) {
      selectStation(station.id);
    } else {
      var refs = linesForStation(station.id);
      if (refs.length) ui.activeLineId = refs[0].id;
      renderLineList();
      renderChrome();
    }
    var world = clientToWorld(event.clientX, event.clientY);
    var drag = {
      type: "station",
      pointerId: event.pointerId,
      stationId: station.id,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: world.x - station.x,
      offsetY: world.y - station.y,
      originalX: station.x,
      originalY: station.y,
      before: snapshot(),
      moved: false
    };
    ui.drag = drag;
    ui.guides = null;
    try { el.mapSvg.setPointerCapture(event.pointerId); } catch (error) {}
    el.workspace.classList.add("is-dragging");
  }

  function handleCanvasPointerDown(event) {
    if (modalState.open) return;
    if (event.isPrimary === false) return;
    if (ui.drag) return;
    closeMenus();
    commitFieldBaseline();
    var isAuxiliary = event.button === 1 || event.button === 2;
    if (ui.spacePressed || isAuxiliary || ui.tool === "pan") {
      beginPan(event, false);
      return;
    }

    var componentEl = event.target && event.target.closest ? event.target.closest(".map-component") : null;
    var virtualEl = event.target && event.target.closest ? event.target.closest(".virtual-node") : null;
    var textBoxEl = event.target && event.target.closest ? event.target.closest(".text-box") : null;
    var iconEl = event.target && event.target.closest ? event.target.closest(".station-icon-badge") : null;
    var labelEl = event.target && event.target.closest ? event.target.closest(".station-label") : null;
    var passingEl = event.target && event.target.closest ? event.target.closest(".station-label-passing") : null;
    var lineTagEl = event.target && event.target.closest ? event.target.closest(".line-tag") : null;
    var stationEl = event.target && event.target.closest ? event.target.closest("[data-station-id]") : null;
    var districtEl = event.target && event.target.closest ? event.target.closest(".district-badge") : null;
    var railBadgeEl = event.target && event.target.closest ? event.target.closest(".rail-station-badge") : null;
    var mergedBadgeEl = event.target && event.target.closest ? event.target.closest(".merged-icon-badge") : null;
    var lineEl = event.target && event.target.closest ? event.target.closest("[data-line-id]") : null;

    if (ui.transferLinkMode && stationEl) {
      var transferTarget = getStation(stationEl.getAttribute("data-station-id"));
      if (transferTarget) {
        event.preventDefault();
        completeTransferLink(transferTarget.id);
        return;
      }
    }

    if (districtEl && ui.tool === "select") {
      var districtStation = getStation(districtEl.getAttribute("data-district-station-id"));
      if (districtStation) {
        beginDistrictBadgeDrag(event, districtStation, districtEl);
        return;
      }
    }

    if (railBadgeEl && ui.tool === "select") {
      var railBadgeStation = getStation(railBadgeEl.getAttribute("data-rail-station-id"));
      if (railBadgeStation) {
        beginStationIconDrag(event, railBadgeStation, "rail", railBadgeEl);
        return;
      }
    }

    if (mergedBadgeEl && ui.tool === "select") {
      var mergedBadgeStation = getStation(mergedBadgeEl.getAttribute("data-merged-station-id"));
      if (mergedBadgeStation) {
        beginStationIconDrag(event, mergedBadgeStation, "merge", mergedBadgeEl);
        return;
      }
    }

    if (componentEl && ui.tool === "select") {
      beginComponentDrag(event, componentEl);
      return;
    }

    if (textBoxEl) {
      var textBoxTarget = getTextBox(textBoxEl.getAttribute("data-textbox-id"));
      if (textBoxTarget) {
        event.preventDefault();
        beginTextBoxDrag(event, textBoxTarget);
        return;
      }
    }

    if (ui.tool === "text") {
      var textWorld = clientToWorld(event.clientX, event.clientY);
      if (!insideArtboard(textWorld.x, textWorld.y)) return;
      event.preventDefault();
      addTextBoxAt(textWorld.x, textWorld.y);
      return;
    }

    if (virtualEl) {
      var virtualNode = getVirtualNode(virtualEl.getAttribute("data-virtual-id"));
      if (virtualNode) {
        event.preventDefault();
        if (ui.tool === "link") {
          linkVirtualToLine(virtualNode.id);
          return;
        }
        if (ui.tool === "virtual") {
          selectVirtualNode(virtualNode.id, { openDrawer: true });
          return;
        }
        if (ui.tool === "station") {
          selectVirtualNode(virtualNode.id, { openDrawer: true });
          showToast("这是虚拟节点，不是车站。若要接入线路，请使用「连站」工具。", "info", 2800);
          return;
        }
        beginVirtualNodeDrag(event, virtualNode);
        return;
      }
    }

    if (iconEl && ui.tool === "select") {
      var iconStation = getStation(iconEl.getAttribute("data-station-id"));
      var iconKey = iconEl.getAttribute("data-icon-key");
      if (iconStation && iconKey) {
        beginStationIconDrag(event, iconStation, iconKey, iconEl);
        return;
      }
    }

    if (lineTagEl && ui.tool === "select") {
      var tagLine = getLine(lineTagEl.getAttribute("data-line-id"));
      var tagIndex = Number(lineTagEl.getAttribute("data-tag-index"));
      if (tagLine && Number.isFinite(tagIndex)) {
        beginLineTagDrag(event, tagLine, lineTagEl, tagIndex);
        return;
      }
    }

    if ((passingEl || labelEl) && stationEl && ui.tool === "select") {
      var labelStation = getStation(stationEl.getAttribute("data-station-id"));
      if (labelStation) {
        if (passingEl) beginPassingLabelDrag(event, labelStation, passingEl);
        else beginLabelDrag(event, labelStation, labelEl);
        return;
      }
    }

    if (stationEl) {
      var station = getStation(stationEl.getAttribute("data-station-id"));
      if (!station) return;
      event.preventDefault();
      if (ui.transferLinkMode) {
        completeTransferLink(station.id);
        return;
      }
      if (ui.tool === "link") {
        linkStationToLine(station);
        return;
      }
      if (ui.tool === "station") {
        selectStation(station.id);
        showToast("这里已有车站「" + displayStationName(station) + "」。使用「连站」工具可以将它接入当前线路。", "info", 2600);
        return;
      }
      if (ui.tool === "virtual") {
        selectStation(station.id);
        showToast("这里已有车站，不能放置虚拟节点。请点击线路区段或空白位置。", "info", 2600);
        return;
      }
      beginStationDrag(event, station);
      return;
    }

    if (lineEl) {
      var line = getLine(lineEl.getAttribute("data-line-id"));
      if (!line) return;
      if (ui.tool === "station") {
        event.preventDefault();
        addStationFromEvent(event);
        return;
      }
      if (ui.tool === "link") {
        showToast("请点击已有车站或虚拟节点，将它接入当前线路。", "info");
        return;
      }
      if (ui.tool === "virtual") {
        var virtualWorld = clientToWorld(event.clientX, event.clientY);
        if (!insideArtboard(virtualWorld.x, virtualWorld.y)) return;
        event.preventDefault();
        addVirtualNodeAt(virtualWorld.x, virtualWorld.y, { lineId: line.id });
        return;
      }
      event.preventDefault();
      selectLine(line.id, { openDrawer: true });
      return;
    }

    if (ui.tool === "virtual") {
      if (event.detail && event.detail > 1) return;
      var virtualPoint = clientToWorld(event.clientX, event.clientY);
      if (!insideArtboard(virtualPoint.x, virtualPoint.y)) return;
      event.preventDefault();
      addVirtualNodeAt(virtualPoint.x, virtualPoint.y);
      return;
    }

    if (ui.tool === "station") {
      if (event.detail && event.detail > 1) return;
      var world = clientToWorld(event.clientX, event.clientY);
      if (!insideArtboard(world.x, world.y)) return;
      event.preventDefault();
      addStationFromEvent(event);
      return;
    }

    if (ui.tool === "link") {
      showToast("请点击已有车站或虚拟节点，将它接入当前线路。", "info");
      return;
    }

    if (ui.tool === "select") {
      if (event.pointerType === "touch" || event.pointerType === "pen") {
        beginPan(event, true);
        return;
      }
      event.preventDefault();
      if (ui.selection) selectNothing();
    }
  }

  function handleWindowPointerMove(event) {
    if (!ui.drag) return;
    if (event.pointerId !== ui.drag.pointerId) return;
    if (ui.drag.type === "pan") {
      var dx = event.clientX - ui.drag.startX;
      var dy = event.clientY - ui.drag.startY;
      if (!ui.drag.moved && Math.hypot(dx, dy) > 3) ui.drag.moved = true;
      ui.view.tx = ui.drag.startTx + dx;
      ui.view.ty = ui.drag.startTy + dy;
      applyView();
      event.preventDefault();
      return;
    }
    if (ui.drag.type === "map-component") {
      var componentDistance = Math.hypot(event.clientX - ui.drag.startX, event.clientY - ui.drag.startY);
      if (!ui.drag.moved && componentDistance < 2) return;
      ui.drag.moved = true;
      var componentDx = (event.clientX - ui.drag.startX) / ui.view.scale;
      var componentDy = (event.clientY - ui.drag.startY) / ui.view.scale;
      var componentOffsetNext = clampComponentOffset(ui.drag.bbox, ui.drag.baseX, ui.drag.baseY, ui.drag.startOffsetX + componentDx, ui.drag.startOffsetY + componentDy);
      var roundedOffset = {
        x: Math.round(componentOffsetNext.x * 10) / 10,
        y: Math.round(componentOffsetNext.y * 10) / 10
      };
      var currentOffset = componentOffset(ui.drag.field);
      if (currentOffset.x === roundedOffset.x && currentOffset.y === roundedOffset.y) return;
      project[ui.drag.field] = roundedOffset;
      if (el.statusText) {
        var componentLabels = { title: "标题", stats: "统计", routeLegend: "线路图例", notesLegend: "注释图例" };
        el.statusText.textContent = "拖动" + (componentLabels[ui.drag.componentType] || "组件") + " · X " + Math.round(roundedOffset.x) + " / Y " + Math.round(roundedOffset.y);
      }
      renderMap();
      event.preventDefault();
      return;
    }
    if (ui.drag.type === "district-badge") {
      var districtDistance = Math.hypot(event.clientX - ui.drag.startX, event.clientY - ui.drag.startY);
      if (!ui.drag.moved && districtDistance < 2) return;
      ui.drag.moved = true;
      var districtDragStation = getStation(ui.drag.stationId);
      if (!districtDragStation) return;
      var districtMetrics = stationDistrictMetrics(districtDragStation);
      if (!districtMetrics) return;
      var districtDx = (event.clientX - ui.drag.startX) / ui.view.scale;
      var districtDy = (event.clientY - ui.drag.startY) / ui.view.scale;
      var districtCenter = clampDistrictBadgeCenter(ui.drag.startCenterX + districtDx, ui.drag.startCenterY + districtDy, districtMetrics);
      districtDragStation.districtOffset = {
        x: Math.round((districtCenter.x - districtDragStation.x) * 10) / 10,
        y: Math.round((districtCenter.y - districtDragStation.y) * 10) / 10
      };
      if (el.statusText) el.statusText.textContent = "拖动行政区标签 · X " + Math.round(districtCenter.x) + " / Y " + Math.round(districtCenter.y);
      renderMap();
      event.preventDefault();
      return;
    }
    if (ui.drag.type === "station-icon") {
      var iconDistance = Math.hypot(event.clientX - ui.drag.startX, event.clientY - ui.drag.startY);
      if (!ui.drag.moved && iconDistance < 2) return;
      ui.drag.moved = true;
      var iconStation = getStation(ui.drag.stationId);
      if (!iconStation) return;
      var iconDx = (event.clientX - ui.drag.startX) / ui.view.scale;
      var iconDy = (event.clientY - ui.drag.startY) / ui.view.scale;
      var iconCenter = clampIconBadgeCenter(ui.drag.startCenterX + iconDx, ui.drag.startCenterY + iconDy);
      if (!iconStation.iconOffsets || typeof iconStation.iconOffsets !== "object") iconStation.iconOffsets = {};
      iconStation.iconOffsets[ui.drag.iconKey] = {
        x: Math.round((iconCenter.x - iconStation.x) * 10) / 10,
        y: Math.round((iconCenter.y - iconStation.y) * 10) / 10
      };
      if (el.statusText) {
        el.statusText.textContent = "拖动特殊图标 · X " + Math.round(iconCenter.x) + " / Y " + Math.round(iconCenter.y);
      }
      renderMap();
      event.preventDefault();
      return;
    }
    if (ui.drag.type === "line-tag") {
      var tagDistance = Math.hypot(event.clientX - ui.drag.startX, event.clientY - ui.drag.startY);
      if (!ui.drag.moved && tagDistance < 2) return;
      ui.drag.moved = true;
      var tagLine = getLine(ui.drag.lineId);
      if (!tagLine) return;
      var tagAnchors = lineTagAnchors(tagLine, lineTagCount(tagLine));
      var tagAnchor = tagAnchors[ui.drag.tagIndex];
      if (!tagAnchor) return;
      var tagDx = (event.clientX - ui.drag.startX) / ui.view.scale;
      var tagDy = (event.clientY - ui.drag.startY) / ui.view.scale;
      var tagCenter = clampLineTagCenter(ui.drag.startCenterX + tagDx, ui.drag.startCenterY + tagDy, ui.drag.width, ui.drag.height);
      var tagOffset = {
        x: Math.round((tagCenter.x - tagAnchor.point.x) * 10) / 10,
        y: Math.round((tagCenter.y - tagAnchor.point.y) * 10) / 10
      };
      if (!Array.isArray(tagLine.tagOffsets)) tagLine.tagOffsets = [];
      tagLine.tagOffsets[ui.drag.tagIndex] = tagOffset;
      if (el.statusText) {
        el.statusText.textContent = "拖动线路编号 · X " + Math.round(tagCenter.x) + " / Y " + Math.round(tagCenter.y);
      }
      renderMap();
      event.preventDefault();
      return;
    }
    if (ui.drag.type === "passing-label") {
      var passingDx = event.clientX - ui.drag.startX;
      var passingDy = event.clientY - ui.drag.startY;
      if (!ui.drag.moved && Math.hypot(passingDx, passingDy) < 2) return;
      var passingStation = getStation(ui.drag.stationId);
      if (!passingStation) return;
      var passingOffset = normaliseTagOffset(clampPassingLabelOffset(passingStation, {
        x: ui.drag.startOffset.x + passingDx / ui.view.scale,
        y: ui.drag.startOffset.y + passingDy / ui.view.scale
      }), WORLD_EXTENT);
      event.preventDefault();
      if (!passingOffset || (passingStation.passingOffset && passingOffset.x === passingStation.passingOffset.x && passingOffset.y === passingStation.passingOffset.y)) return;
      ui.drag.moved = true;
      passingStation.passingOffset = passingOffset;
      renderMap();
      return;
    }
    if (ui.drag.type === "label") {
      var labelDistance = Math.hypot(event.clientX - ui.drag.startX, event.clientY - ui.drag.startY);
      if (!ui.drag.moved && labelDistance < 2) return;
      ui.drag.moved = true;
      var labelStation = getStation(ui.drag.stationId);
      if (!labelStation) return;
      var labelMetrics = stationLabelMetrics(labelStation);
      var dx = (event.clientX - ui.drag.startX) / ui.view.scale;
      var dy = (event.clientY - ui.drag.startY) / ui.view.scale;
      var labelAnchorOffset = stationLabelAnchorOffset(labelStation, labelMetrics);
      var targetLabel = clampFreeLabelOffsets(labelStation, labelMetrics, ui.drag.startLabelX + dx - labelAnchorOffset, ui.drag.startLabelY + dy);
      if (labelStation.label === "free" && labelStation.labelDx === targetLabel.x && labelStation.labelDy === targetLabel.y) return;
      labelStation.label = "free";
      labelStation.labelDx = Math.round(targetLabel.x * 10) / 10;
      labelStation.labelDy = Math.round(targetLabel.y * 10) / 10;
      if (el.statusText) {
        el.statusText.textContent = "拖动站名 · X " + Math.round(labelStation.x + labelStation.labelDx) + " / Y " + Math.round(labelStation.y + labelStation.labelDy);
      }
      renderMap();
      event.preventDefault();
      return;
    }
    if (ui.drag.type === "textbox") {
      var textDistance = Math.hypot(event.clientX - ui.drag.startX, event.clientY - ui.drag.startY);
      if (!ui.drag.moved && textDistance < 2) return;
      ui.drag.moved = true;
      var textBox = getTextBox(ui.drag.boxId);
      if (!textBox) return;
      var textWorld2 = clientToWorld(event.clientX, event.clientY);
      var textTarget = clampTextBoxPosition(textBox, textWorld2.x - ui.drag.offsetX, textWorld2.y - ui.drag.offsetY);
      if (textBox.x === textTarget.x && textBox.y === textTarget.y) return;
      textBox.x = textTarget.x;
      textBox.y = textTarget.y;
      if (el.statusText) {
        el.statusText.textContent = "拖动文本框 · X " + Math.round(textBox.x) + " / Y " + Math.round(textBox.y);
      }
      renderMap();
      event.preventDefault();
      return;
    }
    if (ui.drag.type === "virtual") {
      var virtualDistance = Math.hypot(event.clientX - ui.drag.startX, event.clientY - ui.drag.startY);
      if (!ui.drag.moved && virtualDistance < 2) return;
      ui.drag.moved = true;
      var virtualNode = getVirtualNode(ui.drag.nodeId);
      if (!virtualNode) return;
      var virtualWorld = clientToWorld(event.clientX, event.clientY);
      var virtualTarget = snapDraggedPosition(virtualWorld.x - ui.drag.offsetX, virtualWorld.y - ui.drag.offsetY, null);
      if (virtualNode.x === virtualTarget.x && virtualNode.y === virtualTarget.y && !ui.guides && !virtualTarget.guides) return;
      virtualNode.x = virtualTarget.x;
      virtualNode.y = virtualTarget.y;
      ui.guides = virtualTarget.guides;
      if (el.statusText) {
        el.statusText.textContent = "拖动虚拟节点 · X " + Math.round(virtualNode.x) + " / Y " + Math.round(virtualNode.y);
      }
      renderMap();
      event.preventDefault();
      return;
    }
    if (ui.drag.type === "station") {
      var distance = Math.hypot(event.clientX - ui.drag.startX, event.clientY - ui.drag.startY);
      if (!ui.drag.moved && distance < 2) return;
      ui.drag.moved = true;
      var station = getStation(ui.drag.stationId);
      if (!station) return;
      var world = clientToWorld(event.clientX, event.clientY);
      var target = snapDraggedPosition(world.x - ui.drag.offsetX, world.y - ui.drag.offsetY, station.id);
      if (station.x === target.x && station.y === target.y && !ui.guides && !target.guides) return;
      station.x = target.x;
      station.y = target.y;
      ui.guides = target.guides;
      updateStationFieldsDuringDrag(station);
      renderMap();
      event.preventDefault();
    }
  }

  function handleWindowPointerEnd(event) {
    if (!ui.drag) return;
    if (event && event.pointerId !== ui.drag.pointerId) return;
    var drag = ui.drag;
    ui.drag = null;
    ui.guides = null;
    try { el.mapSvg.releasePointerCapture(drag.pointerId); } catch (error) {}
    el.workspace.classList.remove("is-dragging");
    el.workspace.classList.remove("is-panning");
    el.workspace.classList.remove("is-label-dragging");
    el.workspace.classList.remove("is-line-tag-dragging");
    el.workspace.classList.remove("is-station-icon-dragging");
    el.workspace.classList.remove("is-district-badge-dragging");
    el.workspace.classList.remove("is-component-dragging");

    if (drag.type === "map-component") {
      if (drag.moved) {
        recordBefore(drag.before);
        renderAllPreserveScroll();
        scheduleSave();
      } else if (drag.componentType === "routeLegend" && event && event.type === "pointerup") {
        openProjectSettings("legend");
      } else {
        renderMap();
        renderChrome();
      }
    } else if (drag.type === "district-badge") {
      if (drag.moved) {
        recordBefore(drag.before);
        renderAllPreserveScroll();
        scheduleSave();
      } else {
        renderMap();
        renderChrome();
      }
    } else if (drag.type === "station-icon") {
      if (drag.moved) {
        recordBefore(drag.before);
        renderAllPreserveScroll();
        scheduleSave();
      } else {
        renderMap();
        renderChrome();
        if (window.matchMedia("(max-width:1080px)").matches) openInspectorDrawer();
      }
    } else if (drag.type === "line-tag") {
      if (drag.moved) {
        recordBefore(drag.before);
        renderAllPreserveScroll();
        scheduleSave();
      } else {
        renderMap();
        renderChrome();
        if (window.matchMedia("(max-width:1080px)").matches) openInspectorDrawer();
      }
    } else if (drag.type === "label" || drag.type === "passing-label") {
      if (drag.moved) {
        recordBefore(drag.before);
        renderAllPreserveScroll();
        scheduleSave();
      } else {
        renderMap();
        renderChrome();
        if (window.matchMedia("(max-width:1080px)").matches) openInspectorDrawer();
      }
    } else if (drag.type === "textbox") {
      if (drag.moved) {
        recordBefore(drag.before);
        renderAllPreserveScroll();
        scheduleSave();
      } else {
        renderMap();
        renderChrome();
        if (window.matchMedia("(max-width:1080px)").matches) openInspectorDrawer();
        if (ui.tool === "text") window.setTimeout(function () { focusInspectorField("textbox-text"); }, 80);
      }
    } else if (drag.type === "virtual") {
      if (drag.moved) {
        recordBefore(drag.before);
        renderAllPreserveScroll();
        scheduleSave();
      } else {
        renderMap();
        renderChrome();
        if (window.matchMedia("(max-width:1080px)").matches) openInspectorDrawer();
      }
    } else if (drag.type === "station") {
      if (drag.moved) {
        recordBefore(drag.before);
        renderMap();
        renderChrome();
        var station = getStation(drag.stationId);
        if (station) updateStationFieldsDuringDrag(station);
        scheduleSave();
      } else {
        renderMap();
        renderChrome();
        if (window.matchMedia("(max-width:1080px)").matches) openInspectorDrawer();
      }
    } else if (drag.type === "pan") {
      if (!drag.moved && drag.deselectOnTap) {
        selectNothing();
      }
    }
  }

  function handleMapWheel(event) {
    if (modalState.open) return;
    event.preventDefault();
    closeMenus();
    var factor = Math.exp(-event.deltaY * 0.0015);
    factor = clamp(factor, 0.65, 1.55);
    zoomAt(event.clientX, event.clientY, factor);
  }

  function handleMapDoubleClick(event) {
    if (modalState.open) return;
    var textBoxEl = event.target && event.target.closest ? event.target.closest(".text-box") : null;
    var stationEl = event.target && event.target.closest ? event.target.closest("[data-station-id]") : null;
    var lineEl = event.target && event.target.closest ? event.target.closest("[data-line-id]") : null;
    if (textBoxEl) {
      var textBoxTarget = getTextBox(textBoxEl.getAttribute("data-textbox-id"));
      if (!textBoxTarget) return;
      event.preventDefault();
      selectTextBox(textBoxTarget.id, { openDrawer: true });
      window.setTimeout(function () { focusInspectorField("textbox-text"); }, 80);
      return;
    }
    if (stationEl) {
      var station = getStation(stationEl.getAttribute("data-station-id"));
      if (!station) return;
      selectStation(station.id);
      if (window.matchMedia("(max-width:1080px)").matches) openInspectorDrawer();
      window.setTimeout(function () { focusInspectorField("station-name"); }, 80);
      return;
    }
    if (lineEl) {
      var line = getLine(lineEl.getAttribute("data-line-id"));
      if (!line) return;
      selectLine(line.id);
      window.setTimeout(function () { focusInspectorField("line-name"); }, 50);
    }
  }

  /* =========================================================
     Menus
     ========================================================= */

  function closeMenus() {
    if (!el.fileMenu) return;
    el.fileMenu.hidden = true;
    el.exportMenu.hidden = true;
    el.fileButton.setAttribute("aria-expanded", "false");
    el.exportButton.setAttribute("aria-expanded", "false");
  }

  function toggleMenu(which) {
    var fileOpen = !el.fileMenu.hidden;
    var exportOpen = !el.exportMenu.hidden;
    closeMenus();
    if (which === "file") {
      if (!fileOpen) {
        el.fileMenu.hidden = false;
        el.fileButton.setAttribute("aria-expanded", "true");
      }
    } else if (which === "export") {
      if (!exportOpen) {
        el.exportMenu.hidden = false;
        el.exportButton.setAttribute("aria-expanded", "true");
      }
    }
  }

  /* =========================================================
     Action dispatch
     ========================================================= */

  function handleAction(action, target) {
    if (!action) return;
    commitFieldBaseline();
    closeMenus();
    var lineId = target ? target.getAttribute("data-line-id") : null;
    var stationId = target ? target.getAttribute("data-station-id") : null;

    switch (action) {
      case "undo":
        undo();
        return;
      case "redo":
        redo();
        return;
      case "new-project":
        requestNewBlankProject();
        return;
      case "load-sample":
        requestLoadSample();
        return;
      case "import-json":
        el.fileInput.value = "";
        el.fileInput.click();
        return;
      case "save-json":
        saveProjectFile();
        return;
      case "export-png":
        requestExport("png");
        return;
      case "export-svg":
        requestExport("svg");
        return;
      case "open-help":
        openHelpDialog();
        return;
      case "open-map-settings":
        openProjectSettings();
        return;
      case "new-line":
        openNewLineDialog();
        return;
      case "select-line":
        selectLine(lineId, { openDrawer: true });
        return;
      case "select-station":
        selectStation(stationId, { openDrawer: true });
        return;
      case "toggle-line-visible":
        toggleLineVisibility(lineId);
        return;
      case "open-legend-order":
        focusLegendSettings();
        return;
      case "move-legend-line":
        var step = Number(target.getAttribute("data-step"));
        moveLegendLine(lineId, project.routeLegendOrder.indexOf(lineId) + step, step);
        return;
      case "move-line-layer":
        moveLineLayer(lineId, target.getAttribute("data-direction"));
        return;
      case "set-subtitle-align":
        setProjectChoice("subtitleAlign", target.getAttribute("data-value"), ["left", "center", "right"]);
        return;
      case "set-stats-layout":
        setProjectChoice("statsLayout", target.getAttribute("data-value"), ["horizontal", "vertical"]);
        return;
      case "center-title":
        centerTitleHorizontally();
        return;
      case "begin-transfer-link":
        beginTransferLink(target.getAttribute("data-kind"));
        return;
      case "cancel-transfer-link":
        cancelTransferLink();
        return;
      case "delete-transfer-link":
        deleteTransferLink(target.getAttribute("data-link-id"));
        return;
      case "reset-title-position":
        resetComponentPosition("titleOffset", "标题");
        return;
      case "reset-stats-position":
        resetComponentPosition("statsOffset", "统计");
        return;
      case "reset-route-legend-position":
        resetComponentPosition("routeLegendOffset", "线路图例");
        return;
      case "reset-notes-legend-position":
        resetComponentPosition("notesLegendOffset", "注释图例");
        return;
      case "reset-station-passing":
        var passingStation = getSelectedStation();
        if (!passingStation || !passingStation.passingOffset) return;
        var passingBefore = snapshot();
        passingStation.passingOffset = null;
        recordBefore(passingBefore);
        renderAllPreserveScroll();
        scheduleSave();
        return;
      case "auto-station-district":
        var districtStation = getSelectedStation();
        if (!districtStation) return;
        if (!String(districtStation.district || "").trim()) {
          showToast("请先填写行政区名称。", "info", 1800);
          return;
        }
        if (!districtStation.districtOffset) {
          showToast("行政区标签已在自动避让模式。", "info", 1800);
          return;
        }
        var districtBefore = snapshot();
        districtStation.districtOffset = null;
        recordBefore(districtBefore);
        renderAllPreserveScroll();
        scheduleSave();
        showToast("行政区标签已恢复自动避让。", "success", 2200);
        return;
      case "auto-station-icons":
        var iconTargetStation = getSelectedStation();
        if (!iconTargetStation) return;
        if (!iconTargetStation.iconOffsets || !Object.keys(iconTargetStation.iconOffsets).length) {
          showToast("特殊图标已在自动避让模式。", "info", 1800);
          return;
        }
        var iconBefore = snapshot();
        iconTargetStation.iconOffsets = {};
        recordBefore(iconBefore);
        renderAllPreserveScroll();
        scheduleSave();
        showToast("特殊图标已恢复自动避让。", "success", 2200);
        return;
      case "auto-line-tags":
        var tagLine = getSelectedLine();
        if (!tagLine) return;
        if (!Array.isArray(tagLine.tagOffsets) || !tagLine.tagOffsets.some(Boolean)) {
          showToast("线路编号已在自动避让模式。", "info", 1800);
          return;
        }
        var tagBefore = snapshot();
        tagLine.tagOffsets = [];
        recordBefore(tagBefore);
        renderAllPreserveScroll();
        scheduleSave();
        showToast("线路编号已全部恢复自动避让。", "success", 2200);
        return;
      case "set-rail-style":
        setRailStyle(target.getAttribute("data-scope"), target.getAttribute("data-value"));
        return;
      case "set-theme":
        setTheme(target.getAttribute("data-theme"));
        return;
      case "set-line-color":
        setLineColor(target.getAttribute("data-color"));
        return;
      case "set-textbox-color":
        setTextBoxColor(target.getAttribute("data-color"));
        return;
      case "set-external-rail-color":
        setExternalRailColor(target.getAttribute("data-external-id"), target.getAttribute("data-color"));
        return;
      case "set-path-style":
        setPathStyle(target.getAttribute("data-value"));
        return;
      case "toggle-segment-status":
        toggleLineSegmentStatus(target.getAttribute("data-from"), target.getAttribute("data-to"), target.getAttribute("data-flag"));
        return;
      case "set-label-position":
        setStationLabelDirection(target.getAttribute("data-value"));
        return;
      case "set-label-align":
        setStationLabelAlign(target.getAttribute("data-value"));
        return;
      case "set-station-icon":
        setStationIcon(target.getAttribute("data-value"));
        return;
      case "set-icon-merge":
        setStationIconMerge(target.getAttribute("data-value"));
        return;
      case "add-external-rail":
        addExternalRailway();
        return;
      case "auto-rail-badge":
        autoRailBadge();
        return;
      case "remove-external-rail":
        removeExternalRailway(target.getAttribute("data-external-id"));
        return;
      case "auto-translate-station":
        autoTranslateSelectedStation();
        return;
      case "toggle-station-visible":
        toggleStationVisibility(stationId);
        return;
      case "move-station-up":
        moveLineStation(stationId, -1);
        return;
      case "move-station-down":
        moveLineStation(stationId, 1);
        return;
      case "remove-station-from-line":
        removeStationFromLine(stationId);
        return;
      case "reverse-line":
        reverseSelectedLine();
        return;
      case "delete-line":
        requestDeleteLine();
        return;
      case "delete-station":
        var station = getSelectedStation();
        if (station) deleteStationById(station.id);
        return;
      case "link-virtual-to-line":
        linkVirtualToLine(target.getAttribute("data-virtual-id"));
        return;
      case "unlink-virtual-from-line":
        unlinkVirtualFromLine(target.getAttribute("data-virtual-id"), target.getAttribute("data-line-id"));
        return;
      case "delete-virtual-node":
        deleteVirtualNodeById(target.getAttribute("data-virtual-id"));
        return;
      case "delete-textbox":
        deleteTextBoxById(target.getAttribute("data-textbox-id"));
        return;
      case "draw-line-stations":
        activateLineTool("station");
        return;
      case "link-line-stations":
        activateLineTool("link");
        return;
      case "deselect":
        ui.selection = null;
        ui.guides = null;
        renderAll();
        if (window.matchMedia("(max-width:1080px)").matches) closeInspectorDrawer();
        return;
      case "toggle-grid":
        toggleGridPreference();
        return;
      case "zoom-in":
        zoomAtCenter(1.2);
        return;
      case "zoom-out":
        zoomAtCenter(1 / 1.2);
        return;
      case "fit-view":
        fitView(false);
        return;
      case "center-content":
        centerVisibleContent();
        return;
      case "reset-zoom":
        resetZoom();
        return;
      case "toggle-sidebar":
        if (document.body.classList.contains("sidebar-open")) closeSidebarDrawer();
        else openSidebarDrawer();
        return;
      case "toggle-inspector":
        if (document.body.classList.contains("inspector-open")) closeInspectorDrawer();
        else openInspectorDrawer();
        return;
      default:
        return;
    }
  }

  /* =========================================================
     Keyboard and window events
     ========================================================= */

  function isTypingTarget(target) {
    if (!target) return false;
    var tag = String(target.tagName || "").toLowerCase();
    return tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable;
  }

  function modalFocusables() {
    return Array.prototype.slice.call(el.modalPanel.querySelectorAll("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])"))
      .filter(function (node) { return node.offsetParent !== null || node === document.activeElement; });
  }

  function handleKeyDown(event) {
    if (event.isComposing) return;

    if (modalState.open) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal(true);
        return;
      }
      if (event.key === "Tab") {
        var focusables = modalFocusables();
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        } else if (!el.modalPanel.contains(document.activeElement)) {
          event.preventDefault();
          first.focus();
        }
      }
      return;
    }

    var typing = isTypingTarget(event.target);
    var meta = event.metaKey || event.ctrlKey;

    if (meta && event.key.toLowerCase() === "k" && window.parent !== window) {
      event.preventDefault();
      window.parent.postMessage("railway:search", location.origin === "null" ? "*" : location.origin);
      return;
    }

    if (meta && (event.key === "s" || event.key === "S")) {
      event.preventDefault();
      saveProjectFile();
      return;
    }
    if (meta && (event.key === "z" || event.key === "Z")) {
      if (typing) return;
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
      return;
    }
    if (meta && (event.key === "y" || event.key === "Y")) {
      if (typing) return;
      event.preventDefault();
      redo();
      return;
    }
    if (meta && (event.key === "e" || event.key === "E")) {
      if (typing) return;
      event.preventDefault();
      requestExport("png");
      return;
    }

    if (event.key === "Escape") {
      if (ui.transferLinkMode) { event.preventDefault(); cancelTransferLink(); return; }
      if (el.fileMenu && !el.fileMenu.hidden) { closeMenus(); return; }
      if (el.exportMenu && !el.exportMenu.hidden) { closeMenus(); return; }
      if (document.body.classList.contains("sidebar-open") || document.body.classList.contains("inspector-open")) {
        closeDrawers();
        return;
      }
      if (typing) {
        event.target.blur();
        return;
      }
      if (ui.tool !== "select") {
        setTool("select");
        return;
      }
      if (ui.selection) {
        ui.selection = null;
        ui.guides = null;
        renderAll();
      }
      return;
    }

    if (typing) return;

    if (event.code === "Space") {
      var activeTag = String(document.activeElement && document.activeElement.tagName || "").toLowerCase();
      if (activeTag === "button" || activeTag === "a") return;
      event.preventDefault();
      if (!ui.spacePressed) {
        ui.spacePressed = true;
        el.workspace.classList.add("is-space-ready");
      }
      return;
    }

    if (meta || event.altKey) return;

    var key = String(event.key || "").toLowerCase();
    if (key === "v") { setTool("select"); return; }
    if (key === "s") { setTool("station"); return; }
    if (key === "l") { setTool("link"); return; }
    if (key === "h") { setTool("pan"); return; }
    if (key === "n") { setTool("virtual"); return; }
    if (key === "t") { setTool("text"); return; }
    if (key === "?" || (event.shiftKey && event.key === "/")) {
      event.preventDefault();
      openHelpDialog();
      return;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      if (!ui.selection) return;
      event.preventDefault();
      if (ui.selection.type === "station") {
        deleteStationById(ui.selection.id);
      } else if (ui.selection.type === "virtual") {
        deleteVirtualNodeById(ui.selection.id);
      } else if (ui.selection.type === "textbox") {
        deleteTextBoxById(ui.selection.id);
      } else if (ui.selection.type === "line") {
        requestDeleteLine();
      }
      return;
    }
    if (event.key === "0") {
      event.preventDefault();
      fitView(false);
      return;
    }
    if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoomAtCenter(1.2);
      return;
    }
    if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      zoomAtCenter(1 / 1.2);
      return;
    }
  }

  function handleKeyUp(event) {
    if (event.code === "Space") {
      ui.spacePressed = false;
      el.workspace.classList.remove("is-space-ready");
    }
  }

  function handleResize() {
    if (window.innerWidth > 1080) closeInspectorDrawer();
    if (window.innerWidth > 860) closeSidebarDrawer();
    if (ui.drag) return;
    if (isTypingTarget(document.activeElement)) return;
    fitView(true);
  }

  /* =========================================================
     Setup
     ========================================================= */

  function cacheElements() {
    el = {
      topProjectTitle: byId("topProjectTitle"),
      docButton: byId("docButton"),
      undoButton: byId("undoButton"),
      redoButton: byId("redoButton"),
      saveState: byId("saveState"),
      saveStateText: byId("saveStateText"),
      fileButton: byId("fileButton"),
      fileMenu: byId("fileMenu"),
      menuUndo: byId("menuUndo"),
      menuRedo: byId("menuRedo"),
      exportButton: byId("exportButton"),
      exportMenu: byId("exportMenu"),
      sidebarToggle: byId("sidebarToggle"),
      inspectorToggle: byId("inspectorToggle"),
      helpButton: byId("helpButton"),
      sidebar: byId("sidebar"),
      drawerScrim: byId("drawerScrim"),
      toolGrid: byId("toolGrid"),
      lineList: byId("lineList"),
      lineCountBadge: byId("lineCountBadge"),
      workspace: byId("workspace"),
      mapSvg: byId("mapSvg"),
      toolHint: byId("toolHint"),
      toolHintText: byId("toolHintText"),
      gridButton: byId("gridButton"),
      zoomValue: byId("zoomValue"),
      canvasStatus: byId("canvasStatus"),
      statusSwatch: byId("statusSwatch"),
      statusText: byId("statusText"),
      inspector: byId("inspector"),
      inspectorContent: byId("inspectorContent"),
      modalBackdrop: byId("modalBackdrop"),
      modalPanel: byId("modalPanel"),
      modalClose: byId("modalClose"),
      modalContent: byId("modalContent"),
      fileInput: byId("fileInput"),
      toastContainer: byId("toastContainer")
    };
  }

  function loadInitialProject() {
    var primarySave = null;
    try {
      var storage = window.localStorage;
      primarySave = storage.getItem(STORAGE_KEY);
      var saved = primarySave;
      for (var legacyIndex = 0; saved === null && legacyIndex < LEGACY_STORAGE_KEYS.length; legacyIndex += 1) {
        saved = storage.getItem(LEGACY_STORAGE_KEYS[legacyIndex]);
      }
      if (saved === null) return "sample";

      var data = JSON.parse(saved);
      var source = data && data.project && typeof data.project === "object" ? data.project : data;
      project = normaliseProject(data);
      return primarySave === null || !(Number(source.formatVersion) >= 2) ? "migrate" : "saved";
    } catch (error) {
      unreadableLocalProject = primarySave;
      return "error";
    }
  }

  function bindEvents() {
    el.fileButton.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      toggleMenu("file");
    });
    el.exportButton.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      toggleMenu("export");
    });

    el.modalClose.addEventListener("click", function () {
      if (modalState.open) closeModal(true);
    });
    el.modalBackdrop.addEventListener("click", function (event) {
      if (event.target === el.modalBackdrop) closeModal(true);
    });

    el.fileInput.addEventListener("change", function () {
      var file = el.fileInput.files && el.fileInput.files[0];
      if (file) importProjectFromFile(file);
      el.fileInput.value = "";
    });

    el.drawerScrim.addEventListener("click", function () {
      closeDrawers();
    });

    el.inspector.addEventListener("pointerdown", beginLegendSort);
    el.mapSvg.addEventListener("pointerdown", handleCanvasPointerDown);
    el.mapSvg.addEventListener("wheel", handleMapWheel, { passive: false });
    el.mapSvg.addEventListener("dblclick", handleMapDoubleClick);
    el.mapSvg.addEventListener("contextmenu", function (event) { event.preventDefault(); });
    window.addEventListener("pointermove", handleWindowPointerMove, { passive: false });
    window.addEventListener("pointerup", handleWindowPointerEnd);
    window.addEventListener("pointercancel", handleWindowPointerEnd);

    document.addEventListener("click", function (event) {
      var actionEl = event.target && event.target.closest ? event.target.closest("[data-action]") : null;
      if (actionEl) {
        event.preventDefault();
        handleAction(actionEl.getAttribute("data-action"), actionEl);
        return;
      }
      var toolEl = event.target && event.target.closest ? event.target.closest("[data-tool]") : null;
      if (toolEl) {
        event.preventDefault();
        commitFieldBaseline();
        closeMenus();
        setTool(toolEl.getAttribute("data-tool"));
        return;
      }
      if (!event.target.closest || !event.target.closest(".menu-wrap")) {
        closeMenus();
      }
    });

    document.addEventListener("input", handleFieldInput);
    document.addEventListener("change", handleFieldChange);
    document.addEventListener("focusin", function (event) {
      var target = event.target;
      if (target && target.getAttribute && target.getAttribute("data-field")) {
        ensureFieldBaseline();
      }
    });
    document.addEventListener("focusout", handleFieldFocusOut);

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", function () {
      closeMenus();
      ui.spacePressed = false;
      el.workspace.classList.remove("is-space-ready");
      if (ui.drag) handleWindowPointerEnd(null);
    });
    window.addEventListener("resize", handleResize);
    window.addEventListener("pagehide", flushScheduledSave);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) flushScheduledSave();
    });
  }

  function init() {
    cacheElements();
    if (!/Mac|iPhone|iPad/.test(navigator.platform)) {
      el.menuUndo.querySelector("kbd").textContent = "Ctrl Z";
      el.menuRedo.querySelector("kbd").textContent = "Ctrl Shift Z";
      el.fileMenu.querySelector('[data-action="save-json"] kbd').textContent = "Ctrl S";
    }
    bindEvents();
    var loadState = loadInitialProject();
    ui.activeLineId = project.lines[0] ? project.lines[0].id : null;
    ui.initialised = true;
    renderAll();
    fitView(true);
    if (loadState === "error") {
      setSaveState("error");
      showToast("本地存档无法读取，已显示示例线网。", "error", 4200);
    } else if (loadState === "saved") {
      setSaveState("saved");
    } else {
      saveLocalNow();
    }
  }

  init();

})();
