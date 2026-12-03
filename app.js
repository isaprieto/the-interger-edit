"use strict";

const { constraints, feasible, solveLP, createSearch, plot } = IntegerEdit;
const get = id => document.getElementById(id);
const write = (id, text) => { get(id).textContent = text; };
const decimal = value => Number(value.toFixed(4)).toString();
const pair = (point, format = decimal) => `(${point.map(format).join(", ")})`;
const variableName = index => index === 0 ? "x₁" : "x₂";
const branchLabel = ({ variable, symbol, limit }) => `${variableName(variable)} ${symbol} ${limit}`;
const rootLP = solveLP();
let search = createSearch();
let selected = search.root;
let viewingRoot = false;

function fraction(value) {
  // Vertex denominators divide a determinant of two constraint rows.
  for (let denominator = 1; denominator <= 28; denominator += 1) {
    const numerator = Math.round(value * denominator);
    if (Math.abs(value - numerator / denominator) < 1e-9) {
      return denominator === 1 ? String(numerator) : `${numerator}/${denominator}`;
    }
  }
  return decimal(value);
}

const context = get("plot").getContext("2d");
const colors = { ink: "#282620", burgundy: "#712E3C", olive: "#606B50", taupe: "#A49A89" };

function line(from, to, color, width) {
  context.beginPath();
  context.moveTo(...plot.toCanvas(from));
  context.lineTo(...plot.toCanvas(to));
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

function dot(point, radius, color) {
  context.beginPath();
  context.arc(...plot.toCanvas(point), radius, 0, 2 * Math.PI);
  context.fillStyle = color;
  context.fill();
}

function drawRegion(vertices) {
  if (!vertices.length) return;
  if (vertices.length === 1) {
    dot(vertices[0], 5, colors.olive);
    return;
  }
  if (vertices.length === 2) {
    line(...vertices, colors.olive, 4);
    return;
  }
  const center = vertices.reduce(([x, y], [vx, vy]) => [x + vx, y + vy], [0, 0])
    .map(value => value / vertices.length);
  const angle = ([x, y]) => Math.atan2(y - center[1], x - center[0]);
  const polygon = [...vertices].sort((a, b) => angle(a) - angle(b));
  context.beginPath();
  context.moveTo(...plot.toCanvas(polygon[0]));
  polygon.slice(1).forEach(point => context.lineTo(...plot.toCanvas(point)));
  context.closePath();
  context.fillStyle = "rgba(96,107,80,.14)";
  context.fill();
}

function renderRelaxation() {
  const node = viewingRoot ? search.root : selected;
  const rows = [...constraints, ...node.bounds.map(({ row }) => row)];
  const pending = node.status === "Pending";
  // Previewing a pending node leaves the search queue and explored count intact.
  const lp = node === search.root ? rootLP : pending ? solveLP(rows) : node.lp;
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  const [ox, oy] = plot.toCanvas([0, 0]);
  drawRegion(lp?.vertices ?? []);

  constraints.slice(0, 2).forEach(([a, b, c], index) => {
    context.save();
    const [right, top] = plot.toCanvas([plot.maxX, plot.maxY]);
    context.beginPath();
    context.rect(ox, top, right - ox, oy - top);
    context.clip();
    line([0, c / b], [c / a, 0], index === 0 ? colors.olive : colors.taupe, 3);
    context.restore();
  });
  context.save();
  context.setLineDash([8, 6]);
  for (const { variable, limit } of node.bounds) {
    if (variable === 0) line([limit, 0], [limit, plot.maxY], colors.burgundy, 2);
    else line([0, limit], [plot.maxX, limit], colors.burgundy, 2);
  }
  context.restore();
  line([0, 0], [plot.maxX, 0], colors.ink, 1.5);
  line([0, 0], [0, plot.maxY], colors.ink, 1.5);

  context.font = "20px Georgia";
  context.fillStyle = colors.ink;
  context.textAlign = "center";
  for (let x = 0; x <= plot.maxX; x += 1) {
    const [px] = plot.toCanvas([x, 0]);
    line([x, 0], [x, -.07], colors.ink, 1);
    context.fillText(x, px, oy + 25);
  }
  context.textAlign = "right";
  for (let y = 1; y <= plot.maxY; y += 1) {
    const [, py] = plot.toCanvas([0, y]);
    line([0, y], [-.07, y], colors.ink, 1);
    context.fillText(y, ox - 12, py + 6);
  }
  context.fillText("x₁", 628, oy - 11);
  context.fillText("x₂", ox - 11, 40);

  for (let x = 0; x <= plot.maxX; x += 1) {
    for (let y = 0; y <= plot.maxY; y += 1) {
      if (feasible([x, y], rows)) dot([x, y], 3.5, colors.ink);
    }
  }
  const incumbent = search.incumbent;
  const showIncumbent = incumbent && feasible(incumbent.point, rows);
  if (showIncumbent) {
    dot(incumbent.point, 12, colors.olive);
    dot(incumbent.point, 9, "#F8F5ED");
  }
  if (lp) dot(lp.point, 7, colors.burgundy);
  get("integer-key").hidden = !showIncumbent;
  get("lp-key").hidden = !lp;
  get("branch-key").hidden = !node.bounds.length;

  const label = node === search.root ? `Node ${node.id} · Root relaxation` :
    `Node ${node.id}${pending ? " preview" : ""}`;
  const description = lp ? `${pair(lp.point, fraction)} · Z = ${fraction(lp.value)}` : "No feasible region";
  const bounds = node.bounds.map(branchLabel).join(", ");
  write("plot-heading", `${label} · ${description}`);
  write("lp-node", label);
  write("lp-point", lp ? pair(lp.point, fraction) : "No feasible solution");
  write("lp-bound", lp ? boundLabel(lp.value) : "—");
  write("vertices", lp ? lp.vertices.map(point => pair(point, fraction)).join(", ") : "None");
  write("lp-branches", bounds || "None");
  const toggle = get("show-root");
  toggle.hidden = selected === search.root;
  toggle.textContent = viewingRoot ? `Return to Node ${selected.id}` : "Show root relaxation";
  write("branch-key", `┄ ${bounds}`);
  get("plot").setAttribute("aria-label", [
    label,
    bounds && `Branching constraints: ${bounds}`,
    lp ? `Feasible region with vertices ${lp.vertices.map(point => pair(point, fraction)).join(", ")}. LP maximum at ${pair(lp.point, fraction)} with objective ${fraction(lp.value)}` : description,
    showIncumbent && `Best integer point at ${pair(incumbent.point)}`,
  ].filter(Boolean).join(". ") + ".");
}

function element(tag, text, className) {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  if (className) item.className = className;
  return item;
}

function boundLabel(value) {
  const exact = fraction(value);
  return exact.includes("/") ? `${exact} ≈ ${decimal(value)}` : exact;
}

function decision(node) {
  if (node.status === "Pending") return "Waiting to be explored. The graph shows an LP preview.";
  if (node.status === "Infeasible") return "The constraints have no common feasible point. Close the node.";
  const bound = `LP upper bound ${fraction(node.lp.value)}.`;
  if (node.status === "Pruned by bound") {
    return `${bound} The incumbent is already ${node.incumbentBefore.value}, so this branch cannot improve it.`;
  }
  if (node.status === "Integer") {
    const previous = node.incumbentBefore;
    const update = previous ? `Raise the incumbent from ${previous.value} to ${decimal(node.lp.value)}.` :
      `Set the first incumbent to ${decimal(node.lp.value)}.`;
    return `${bound} The LP maximizer ${pair(node.lp.point)} is integer and attains the bound. ${update}`;
  }
  const [lower, upper] = node.children;
  const variable = lower.branch.variable;
  return `${bound} ${variableName(variable)} = ${fraction(node.lp.point[variable])} is fractional. Split into ${branchLabel(lower.branch)} and ${branchLabel(upper.branch)}.`;
}

function renderTree() {
  const tree = get("tree");
  const diagram = element("div", "", "tree-diagram");
  const positions = new Map();
  const column = 140;
  const row = 112;
  const nodeHeight = 46;
  let leaves = 0;
  let deepest = 0;

  function place(node, depth) {
    const children = node.children.map(child => place(child, depth + 1));
    const x = children.length ? children.reduce((sum, child) => sum + child.x, 0) / children.length :
      (leaves++ + .5) * column;
    const position = { x, y: 8 + depth * row };
    positions.set(node, position);
    deepest = Math.max(deepest, depth);
    return position;
  }

  place(search.root, 0);
  diagram.style.width = `${leaves * column}px`;
  diagram.style.height = `${deepest * row + nodeHeight + 18}px`;
  for (const node of search.nodes) {
    const { x, y } = positions.get(node);
    for (const child of node.children) {
      const target = positions.get(child);
      const dx = target.x - x;
      const dy = target.y - y - nodeHeight;
      const edge = element("span", "", "tree-edge");
      edge.setAttribute("aria-hidden", "true");
      edge.style.left = `${x}px`;
      edge.style.top = `${y + nodeHeight}px`;
      edge.style.width = `${Math.hypot(dx, dy)}px`;
      edge.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
      const label = element("span", branchLabel(child.branch), "tree-branch");
      label.setAttribute("aria-hidden", "true");
      label.style.left = `${x + dx * .7}px`;
      label.style.top = `${target.y - 17}px`;
      diagram.append(edge, label);
    }
    const button = element("button", "", "node");
    button.type = "button";
    button.dataset.node = node.id;
    button.setAttribute("aria-label", `Node ${node.id}, ${node.branch ? branchLabel(node.branch) : "root"}, ${node.status}`);
    button.setAttribute("aria-pressed", String(node === selected));
    button.style.left = `${x}px`;
    button.style.top = `${y}px`;
    button.append(element("strong", `Node ${node.id}${node === search.root ? " · Root" : ""}`),
      element("span", node.status, node.status === "Integer" ? "olive" : "burgundy"));
    button.addEventListener("click", () => {
      tree.querySelector('[aria-pressed="true"]').setAttribute("aria-pressed", "false");
      selected = node;
      viewingRoot = false;
      button.setAttribute("aria-pressed", "true");
      renderDetail();
      renderRelaxation();
    });
    diagram.append(button);
  }
  tree.replaceChildren(diagram);
  const active = tree.querySelector('[aria-pressed="true"]');
  tree.scrollLeft = active.offsetLeft + diagram.offsetLeft - tree.clientWidth / 2;
  if (active.offsetTop < tree.scrollTop) tree.scrollTop = active.offsetTop - 8;
  const bottom = active.offsetTop + active.offsetHeight + 8;
  if (bottom > tree.scrollTop + tree.clientHeight) tree.scrollTop = bottom - tree.clientHeight;
}

function renderLog() {
  const log = get("log");
  const visited = search.nodes.filter(node => node.visit !== null).sort((a, b) => a.visit - b.visit);
  log.hidden = !visited.length;
  get("log-empty").hidden = Boolean(visited.length);
  log.replaceChildren(...visited.map(node => {
    const entry = element("li");
    entry.append(element("strong", `Node ${node.id} · ${node.status}`),
      element("p", decision(node)));
    return entry;
  }));
  log.scrollTop = log.scrollHeight;
}

function renderDetail() {
  const rows = element("dl", "", "figures");
  const values = [
    ["Status", selected.status],
    ["Added constraints", selected.bounds.map(branchLabel).join(", ") || "None"],
    ["LP solution", selected.lp ? pair(selected.lp.point, fraction) : "—"],
    ["LP upper bound", selected.lp ? fraction(selected.lp.value) : "—"],
  ];
  for (const [label, value] of values) rows.append(element("dt", label), element("dd", value));
  const graphLink = element("a", "View node graph");
  graphLink.href = "#node-graph";
  graphLink.addEventListener("click", () => {
    viewingRoot = false;
    renderRelaxation();
  });
  get("detail").replaceChildren(element("h3", `Node ${selected.id}`), rows,
    element("p", decision(selected)), graphLink);
}

function render() {
  const { explored, remaining, incumbent } = search;
  const finished = remaining === 0;
  write("progress", `${explored} explored · ${remaining} pending · ${incumbent ? `Best integer value ${incumbent.value}` : "No integer solution found yet"}`);
  renderTree();
  renderDetail();
  renderRelaxation();
  renderLog();

  get("result-data").hidden = !finished || !incumbent;
  get("proof").hidden = !finished || !incumbent;
  if (finished && incumbent) {
    write("result", `Node ${incumbent.node} found the optimal integer solution.`);
    const count = status => search.nodes.filter(node => node.status === status).length;
    write("proof", `Each split covered all integer choices in its parent node. At the end, ${count("Infeasible")} leaves had no feasible point, ${count("Integer")} leaves attained their LP bounds at integer points, and ${count("Pruned by bound")} had LP bounds at or below the incumbent when closed. With no nodes left open, no feasible integer point can exceed ${incumbent.value}.`);
    write("best-point", pair(incumbent.point));
    write("best-value", incumbent.value);
    write("final-count", explored);
  } else {
    write("result", finished ? "The integer program is infeasible." :
      "Step through the search or run it to the end to certify the optimum.");
  }
  get("step").disabled = finished;
  get("run").disabled = finished;
}

function advance(runToEnd) {
  viewingRoot = false;
  selected = search.step() || selected;
  while (runToEnd && search.remaining) selected = search.step();
  render();
  if (!search.remaining) get("tree").querySelector(`[data-node="${selected.id}"]`).focus();
}

get("step").addEventListener("click", () => advance(false));
get("run").addEventListener("click", () => advance(true));
get("reset").addEventListener("click", () => {
  search = createSearch();
  selected = search.root;
  viewingRoot = false;
  render();
});

get("show-root").addEventListener("click", () => {
  viewingRoot = !viewingRoot;
  renderRelaxation();
});

write("root-point", pair(rootLP.point, fraction));
write("root-bound", boundLabel(rootLP.value));
render();
