"use strict";

window.WoodLineEulerianSolver = class EulerianSolver {
  static getOddDegreeNodes(nodeCount, unvisitedEdges) {
    const deg = new Array(nodeCount).fill(0);
    unvisitedEdges.forEach(([u, v]) => {
      deg[u]++;
      deg[v]++;
    });
    const odd = [];
    deg.forEach((d, i) => {
      if (d % 2 !== 0) odd.push(i);
    });
    return odd;
  }

  static isConnected(nodeCount, edges, requiredStart = null) {
    if (edges.length === 0) return true;
    const adj = Array.from({ length: nodeCount }, () => []);
    const active = new Set();
    edges.forEach(([u, v]) => {
      adj[u].push(v);
      adj[v].push(u);
      active.add(u);
      active.add(v);
    });
    if (requiredStart !== null && !active.has(requiredStart)) {
      return false;
    }
    const start = requiredStart !== null ? requiredStart : edges[0][0];
    const visited = new Set([start]);
    const queue = [start];
    while (queue.length > 0) {
      const u = queue.shift();
      for (let i = 0; i < adj[u].length; i++) {
        const v = adj[u][i];
        if (!visited.has(v)) {
          visited.add(v);
          queue.push(v);
        }
      }
    }
    return visited.size === active.size;
  }

  // Finds full Eulerian trail starting from current or optimal node in O(E) using Hierholzer's algorithm
  static solve(nodeCount, unvisitedEdges, startNode = null) {
    if (unvisitedEdges.length === 0) return [];

    // Deduplicate undirected edges so hint always aligns with visitedEdges Set
    const seen = new Set();
    const edgeList = [];
    for (let i = 0; i < unvisitedEdges.length; i++) {
      const u = unvisitedEdges[i][0];
      const v = unvisitedEdges[i][1];
      if (u === v) continue;
      const key = u < v ? `${u}-${v}` : `${v}-${u}`;
      if (!seen.has(key)) {
        seen.add(key);
        edgeList.push({ u, v, origIdx: i, used: false });
      }
    }

    if (edgeList.length === 0) return [];

    const pairs = edgeList.map((e) => [e.u, e.v]);
    const oddNodes = this.getOddDegreeNodes(nodeCount, pairs);

    if (oddNodes.length !== 0 && oddNodes.length !== 2) {
      return null; // Unsolvable from this state
    }

    let start = startNode;
    if (start === null) {
      start = oddNodes.length === 2 ? oddNodes[0] : edgeList[0].u;
    } else {
      if (oddNodes.length === 2 && !oddNodes.includes(start)) {
        return null; // Player must start from an odd-degree node
      }
    }

    if (!this.isConnected(nodeCount, pairs, start)) {
      return null; // Remaining edges are disconnected from current node
    }

    // Build adjacency lists
    const adj = Array.from({ length: nodeCount }, () => []);
    edgeList.forEach((e) => {
      adj[e.u].push({ to: e.v, edge: e });
      adj[e.v].push({ to: e.u, edge: e });
    });

    // Hierholzer's algorithm (iterative, O(E))
    const edgeIdxPtr = new Array(nodeCount).fill(0);
    const stack = [{ node: start, edgeIdx: -1 }];
    const reversedPath = [];

    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      const u = top.node;
      const list = adj[u];

      while (edgeIdxPtr[u] < list.length && list[edgeIdxPtr[u]].edge.used) {
        edgeIdxPtr[u]++;
      }

      if (edgeIdxPtr[u] < list.length) {
        const { to, edge } = list[edgeIdxPtr[u]];
        edgeIdxPtr[u]++;
        edge.used = true;
        stack.push({ node: to, edgeIdx: edge.origIdx });
      } else {
        stack.pop();
        reversedPath.push(top);
      }
    }

    if (reversedPath.length - 1 !== edgeList.length) {
      return null;
    }

    reversedPath.reverse();
    const path = [];
    for (let i = 1; i < reversedPath.length; i++) {
      path.push({
        from: reversedPath[i - 1].node,
        to: reversedPath[i].node,
        edgeIdx: reversedPath[i].edgeIdx,
      });
    }
    return path;
  }
};
