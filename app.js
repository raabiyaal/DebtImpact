const state = {
  metric: null
};

const svg = d3.select("#map");
const mapGroup = svg.append("g").attr("class", "map-layer");
const tooltip = d3.select("#tooltip");
const legend = d3.select("#legend");
const metricButtons = document.querySelector("#metric-buttons");
const metricLabel = document.querySelector("#metric-label");

const projection = d3.geoAlbersUsa().scale(1200).translate([480, 300]);
const path = d3.geoPath().projection(projection);

const zoom = d3.zoom()
  .scaleExtent([1, 8])
  .on("zoom", ({ transform }) => mapGroup.attr("transform", transform));

svg.call(zoom);

document.querySelectorAll(".zoom-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const factor = btn.dataset.zoom === "in" ? 1.25 : 0.8;
    svg.transition().duration(200).call(zoom.scaleBy, factor);
  });
});

const stateFipsToName = {
  "01": "Alabama",
  "02": "Alaska",
  "04": "Arizona",
  "05": "Arkansas",
  "06": "California",
  "08": "Colorado",
  "09": "Connecticut",
  "10": "Delaware",
  "11": "District of Columbia",
  "12": "Florida",
  "13": "Georgia",
  "15": "Hawaii",
  "16": "Idaho",
  "17": "Illinois",
  "18": "Indiana",
  "19": "Iowa",
  "20": "Kansas",
  "21": "Kentucky",
  "22": "Louisiana",
  "23": "Maine",
  "24": "Maryland",
  "25": "Massachusetts",
  "26": "Michigan",
  "27": "Minnesota",
  "28": "Mississippi",
  "29": "Missouri",
  "30": "Montana",
  "31": "Nebraska",
  "32": "Nevada",
  "33": "New Hampshire",
  "34": "New Jersey",
  "35": "New Mexico",
  "36": "New York",
  "37": "North Carolina",
  "38": "North Dakota",
  "39": "Ohio",
  "40": "Oklahoma",
  "41": "Oregon",
  "42": "Pennsylvania",
  "44": "Rhode Island",
  "45": "South Carolina",
  "46": "South Dakota",
  "47": "Tennessee",
  "48": "Texas",
  "49": "Utah",
  "50": "Vermont",
  "51": "Virginia",
  "53": "Washington",
  "54": "West Virginia",
  "55": "Wisconsin",
  "56": "Wyoming",
  "60": "American Samoa",
  "66": "Guam",
  "69": "Northern Mariana Islands",
  "72": "Puerto Rico",
  "78": "U.S. Virgin Islands"
};

const numericFormatter = d3.format(",.2f");

const normalizeFips = value => {
  if (value === null || value === undefined) return null;
  const cleaned = String(value).replace(/\D/g, "");
  if (!cleaned) return null;
  return cleaned.padStart(5, "0");
};

const getFipsKey = row => {
  const keys = Object.keys(row);
  const direct = keys.find(k => k.toLowerCase() === "fips");
  if (direct) return direct;
  const fipsCode = keys.find(k => k.toLowerCase().includes("fips"));
  return fipsCode || null;
};

const toNumber = value => {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(String(value).replace(/,/g, ""));
  return Number.isFinite(num) ? num : null;
};

const industryColumnPattern = /^10(11|12|13|21|22|23|24|25|26)\b/;
const allowedIndustryColumns = new Set([
  "1023 Financial activities",
  "1026 Leisure and hospitality"
]);

const excludedMetricPatterns = [
  /^Unemployment Rate 2019$/i,
  /^Unemployment Rate 2020$/i,
  /^Unemployment Rate 2015$/i
];

const displayNameMap = new Map([
  ["Change in Unemployment 2020-2019 (US BLS)", "Change in Unemployment (2019 to 2020)"],
  ["Household Debt 2019Q4 - The Fed (Debt to Income)", "Household Debt to Income (End of 2019)"],
  ["Education 2015–2019 ACS 5-Year estimate - Census (% of Bachelors over the age of 25)", "Education - % of Bachelors over the age of 25"],
  ["1023 Financial activities", "Industry - Financial (as a % of total industry)"],
  ["1026 Leisure and hospitality", "Industry - Leisure (as a % of total industry)"],
  ["Change in Unemployment 2019-2015 (US BLS)", "Change in Unemployment (2015 to 2019)"],
  ["Personal Income 2019", "Personal Income as of 2019"]
]);

const primaryOrder = [
  "Change in Unemployment 2020-2019 (US BLS)",
  "Household Debt 2019Q4 - The Fed (Debt to Income)"
];

const controlOrder = [
  "Education 2015–2019 ACS 5-Year estimate - Census (% of Bachelors over the age of 25)",
  "1023 Financial activities",
  "1026 Leisure and hospitality",
  "Change in Unemployment 2019-2015 (US BLS)",
  "Personal Income 2019"
];

const buildMetricList = (rows, fipsKey) => {
  const columns = new Set();
  rows.forEach(row => Object.keys(row).forEach(key => columns.add(key)));

  return [...columns].filter(key => {
    if (key === fipsKey) return false;
    if (!key || /^Unnamed:/i.test(key)) return false;
    if (industryColumnPattern.test(key) && !allowedIndustryColumns.has(key)) return false;
    if (excludedMetricPatterns.some(pattern => pattern.test(key))) return false;
    let hasNumeric = false;
    for (const row of rows) {
      const value = toNumber(row[key]);
      if (value !== null) {
        hasNumeric = true;
        break;
      }
    }
    return hasNumeric;
  });
};

const formatValue = value => {
  if (value === null || value === undefined || Number.isNaN(value)) return "No data";
  const formatted = numericFormatter(value);
  return formatted.replace(/\.00$/, "");
};

function renderLegend(minVal, maxVal, label, note) {
  const safeMin = Number.isFinite(minVal) ? minVal : 0;
  const safeMax = Number.isFinite(maxVal) ? maxVal : 0;

  legend.selectAll("canvas, .legend-labels").remove();

  const scale = d3.scaleLinear()
    .domain([safeMin, safeMax])
    .range([0, 1]);

  const width = 280;
  const height = 18;

  const canvas = legend.append("canvas")
    .attr("width", width)
    .attr("height", height)
    .node();

  const ctx = canvas.getContext("2d");
  for (let i = 0; i < width; i++) {
    ctx.fillStyle = d3.interpolateBlues(scale(safeMin + (safeMax - safeMin) * (i / (width - 1))));
    ctx.fillRect(i, 0, 1, height);
  }

  legend.append("div")
    .attr("class", "legend-labels")
    .style("width", `${width}px`)
    .html(`
      <span>${formatValue(safeMin)}</span>
      <span>${formatValue(safeMax)}</span>
    `);

  metricLabel.textContent = note ? `${label} (${note})` : label;
}

function createColorScale(values) {
  const sorted = [...values].filter(v => Number.isFinite(v)).sort((a, b) => a - b);
  const minVal = d3.min(sorted);
  const maxVal = d3.max(sorted);
  const safeMin = Number.isFinite(minVal) ? minVal : 0;
  const safeMax = Number.isFinite(maxVal) ? maxVal : 0;

  const p5 = sorted.length ? d3.quantile(sorted, 0.05) : safeMin;
  const p95 = sorted.length ? d3.quantile(sorted, 0.95) : safeMax;
  const clipMin = Number.isFinite(p5) ? p5 : safeMin;
  const clipMax = Number.isFinite(p95) ? p95 : safeMax;

  const domain = clipMin === clipMax ? [clipMin - 1, clipMax + 1] : [clipMin, clipMax];

  return {
    scale: d3.scaleSequential(d3.interpolateBlues).domain(domain).clamp(true),
    minVal: clipMin,
    maxVal: clipMax,
    note: "p5–p95"
  };
}

const getCountyName = feature =>
  feature?.properties?.NAME ||
  feature?.properties?.name ||
  "County";

const getStateName = feature => {
  const fips = feature?.properties?.STATE;
  if (fips && stateFipsToName[fips]) return stateFipsToName[fips];
  return feature?.properties?.state || "State";
};

const getFeatureFips = feature => {
  if (feature?.id) return String(feature.id).padStart(5, "0");
  if (feature?.properties?.STATE && feature?.properties?.COUNTY) {
    return `${feature.properties.STATE}${feature.properties.COUNTY}`.padStart(5, "0");
  }
  if (feature?.properties?.GEOID) return String(feature.properties.GEOID).padStart(5, "0");
  return null;
};

function renderMap(geoData, dataByFips, metric) {
  const values = [];
  geoData.features.forEach(feature => {
    const fips = getFeatureFips(feature);
    const value = fips ? dataByFips.get(fips)?.[metric] : null;
    if (value !== null && value !== undefined && !Number.isNaN(value)) {
      values.push(value);
    }
  });

  const { scale, minVal, maxVal, note } = createColorScale(values);
  renderLegend(minVal, maxVal, metric, note);

  mapGroup.selectAll("path")
    .data(geoData.features, d => getFeatureFips(d))
    .join("path")
    .attr("d", path)
    .attr("class", "county")
    .attr("fill", d => {
      const fips = getFeatureFips(d);
      const value = fips ? dataByFips.get(fips)?.[metric] : null;
      return value !== null && value !== undefined ? scale(value) : "#e2e8f0";
    })
    .on("pointermove", (event, d) => {
      const fips = getFeatureFips(d);
      const row = fips ? dataByFips.get(fips) : null;
      const value = row?.[metric];

      tooltip
        .style("opacity", 1)
        .style("left", `${event.pageX + 15}px`)
        .style("top", `${event.pageY + 15}px`)
        .html(`
          <div class="tooltip-title">${getCountyName(d)}, ${getStateName(d)}</div>
          <div><span>${metric}:</span> ${formatValue(value)}</div>
        `);
    })
    .on("pointerout", () => tooltip.style("opacity", 0));
}

function setActiveButton(metric) {
  [...metricButtons.querySelectorAll(".btn")].forEach(btn => {
    btn.classList.toggle("active", btn.dataset.metric === metric);
  });
}

function buildButtons(metrics, onSelect) {
  metricButtons.innerHTML = "";

  const ordered = [
    ...primaryOrder.filter(m => metrics.includes(m)),
    ...controlOrder.filter(m => metrics.includes(m)),
    ...metrics.filter(m => !primaryOrder.includes(m) && !controlOrder.includes(m))
  ];

  ordered.forEach((metric, index) => {
    if (index === primaryOrder.filter(m => metrics.includes(m)).length) {
      const divider = document.createElement("div");
      divider.className = "control-divider";
      divider.textContent = "Choose Variables";
      metricButtons.appendChild(divider);
    }
    const button = document.createElement("button");
    button.className = "btn";
    button.dataset.metric = metric;
    button.textContent = displayNameMap.get(metric) || metric;
    button.addEventListener("click", () => onSelect(metric));
    metricButtons.appendChild(button);
  });
}

async function loadCsv(file) {
  try {
    const response = await fetch(file);
    if (!response.ok) return null;
    const text = await response.text();
    return d3.csvParse(text);
  } catch (error) {
    return null;
  }
}

async function loadXlsx(file) {
  try {
    const response = await fetch(file);
    if (!response.ok) return null;
    const data = await response.arrayBuffer();
    const workbook = XLSX.read(data, { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    return XLSX.utils.sheet_to_json(sheet, { defval: null });
  } catch (error) {
    return null;
  }
}

async function loadData() {
  const table = await loadCsv("Master_Data.csv") || await loadXlsx("Master Data.xlsx");
  if (!table) {
    throw new Error("Data file not found. Expected Master_Data.csv or Master Data.xlsx.");
  }

  const fipsKey = getFipsKey(table[0] || {});
  if (!fipsKey) {
    throw new Error("No FIPS column found. Expected a column named FIPS or FIPS Code.");
  }

  const rows = table.map(row => {
    const fips = normalizeFips(row[fipsKey]);
    const parsed = { __fips: fips };
    Object.keys(row).forEach(key => {
      if (key === fipsKey) return;
      parsed[key] = toNumber(row[key]);
    });
    return parsed;
  }).filter(row => row.__fips);

  const metrics = buildMetricList(table, fipsKey);
  const defaultMetric = metrics.find(m => m.toLowerCase().includes("change in unemployment 2020-2019")) || metrics[0];

  return {
    dataByFips: new Map(rows.map(row => [row.__fips, row])),
    metrics,
    defaultMetric
  };
}

async function start() {
  try {
    const [geoData, data] = await Promise.all([
      d3.json("https://raw.githubusercontent.com/plotly/datasets/master/geojson-counties-fips.json"),
      loadData()
    ]);

    state.metric = data.defaultMetric;
    buildButtons(data.metrics, metric => {
      state.metric = metric;
      setActiveButton(metric);
      renderMap(geoData, data.dataByFips, metric);
    });

    setActiveButton(state.metric);
    renderMap(geoData, data.dataByFips, state.metric);
  } catch (error) {
    console.error("Map init failed:", error);
  }
}

start();
