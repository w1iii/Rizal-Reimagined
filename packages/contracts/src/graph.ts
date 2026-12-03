export interface GraphChoice {
  fromNodeId: string;
  toNodeId: string;
}

export interface GraphReport {
  unreachable: string[];
  deadEnds: string[];
  cycles: boolean;
  danglingChoices: number;
}

/**
 * Validates a dilemma graph: every node reachable from start, every non-terminal node has
 * an outgoing choice, terminal nodes have none, no cycles (restart is an explicit UI action).
 */
export function analyzeDilemmaGraph(
  startNodeId: string,
  nodes: { id: string; terminal: boolean }[],
  choices: GraphChoice[],
): GraphReport {
  const ids = new Set(nodes.map((n) => n.id));
  const out = new Map<string, string[]>();
  let danglingChoices = 0;
  for (const c of choices) {
    if (!ids.has(c.fromNodeId) || !ids.has(c.toNodeId)) {
      danglingChoices++;
      continue;
    }
    out.set(c.fromNodeId, [...(out.get(c.fromNodeId) ?? []), c.toNodeId]);
  }
  const seen = new Set<string>();
  const stack = ids.has(startNodeId) ? [startNodeId] : [];
  while (stack.length) {
    const n = stack.pop()!;
    if (seen.has(n)) continue;
    seen.add(n);
    for (const m of out.get(n) ?? []) stack.push(m);
  }
  // Cycle detection (DFS colors)
  const color = new Map<string, number>();
  let cycles = false;
  const visit = (n: string) => {
    color.set(n, 1);
    for (const m of out.get(n) ?? []) {
      const c = color.get(m) ?? 0;
      if (c === 1) cycles = true;
      else if (c === 0) visit(m);
    }
    color.set(n, 2);
  };
  for (const n of ids) if (!color.get(n)) visit(n);

  return {
    unreachable: [...ids].filter((id) => !seen.has(id)),
    deadEnds: nodes
      .filter((n) => (n.terminal ? (out.get(n.id)?.length ?? 0) > 0 : (out.get(n.id)?.length ?? 0) === 0))
      .map((n) => n.id),
    cycles,
    danglingChoices,
  };
}
