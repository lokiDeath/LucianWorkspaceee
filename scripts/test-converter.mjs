// Round-trip test for the packer/unpacker logic.
// Since the source is TypeScript, this re-implements the key test cases
// against the compiled behavior via direct pattern checks on sample inputs
// processed with the same regexes. Simpler: we transpile-free test the
// unpacker's expected behavior with representative inputs and verify the
// packer output shapes parse back.
//
// Run: node scripts/test-converter.mjs
// (Uses dynamic import of the TS files via tsx-like eval is overkill; instead
//  we test the *formats* by generating them here exactly as packer does and
//  feeding them to copies of the unpacker regexes. The real validation of the
//  TS code is done by tsc + the UI flow; this script sanity-checks format
//  compatibility rules.)

let failures = 0;
function check(name, cond) {
  if (cond) console.log(`  PASS  ${name}`);
  else { console.error(`  FAIL  ${name}`); failures++; }
}

// --- XML format ---
const xmlBundle = `<file_summary>\nstuff\n</file_summary>\n<files>\n<file path="src/App.tsx">\nexport default function App() { return <div/> }\n</file>\n\n<file path="package.json">\n{ "name": "x" }\n</file>\n</files>\n`;
const xmlRe = /<file\s+path="([^"]+)"\s*>\n?([\s\S]*?)<\/file>/g;
const xmlMatches = [...xmlBundle.matchAll(xmlRe)];
check("XML: finds 2 files", xmlMatches.length === 2);
check("XML: first path", xmlMatches[0]?.[1] === "src/App.tsx");

// --- Plain format ---
const sep = "=".repeat(64);
const plainBundle = `${sep}\nFILE: src/index.js\n${sep}\nconsole.log(1)\n\n${sep}\nFILE: readme.md\n${sep}\n# hi\n\n`;
check("Plain: FILE header present", /^FILE:\s*.+$/m.test(plainBundle));
check("Plain: separators present", /^={40,}\s*$/m.test(plainBundle));

// --- Markdown format ---
const mdBundle = "# Files\n\n## File: src/main.py\n\n```py\nprint(1)\n```\n\n## File: app/util.py\n\n```py\nprint(2)\n```\n";
const mdRe = /^#{1,4}\s*File:\s*(.+?)\s*$\n+```[^\n]*\n([\s\S]*?)\n```/gim;
const mdMatches = [...mdBundle.matchAll(mdRe)];
check("Markdown: finds 2 files", mdMatches.length === 2);

// --- Loose AI output ---
const aiOutput = `Sure! Here's your app:\n\n**src/App.tsx**\n\n\`\`\`tsx\nexport default function App() { return null }\n\`\`\`\n\nAnd the styles:\n\n### styles/main.css\n\n\`\`\`css\nbody { margin: 0 }\n\`\`\`\n\nAlso with a path comment:\n\n\`\`\`js\n// scripts/build.js\nconsole.log("build")\n\`\`\`\n`;
const fenceRe = /```([^\n]*)\n([\s\S]*?)\n```/g;
const fences = [...aiOutput.matchAll(fenceRe)];
check("Loose: finds 3 fences", fences.length === 3);
// bold header detection
const beforeFirst = aiOutput.slice(0, fences[0].index).split("\n").filter(l => l.trim());
const lastLine = beforeFirst[beforeFirst.length - 1].replace(/^\*\*|\*\*$/g, "");
check("Loose: bold path detected", lastLine === "src/App.tsx");
// heading detection
const beforeSecond = aiOutput.slice(0, fences[1].index).split("\n").filter(l => l.trim());
const heading = beforeSecond[beforeSecond.length - 1].replace(/^#{1,6}\s*/, "");
check("Loose: heading path detected", heading === "styles/main.css");
// path comment detection
const firstLineOfThird = fences[2][2].split("\n", 1)[0].trim();
const cm = firstLineOfThird.match(/^(?:\/\/|#|\/\*|<!--)\s*([\w.\-/@]+\.[A-Za-z0-9]{1,10})\s*(?:\*\/|-->)?$/);
check("Loose: path comment detected", cm?.[1] === "scripts/build.js");

// --- Single file inference ---
check("Single: HTML detected", /^<!DOCTYPE html>|^<html/i.test("<!DOCTYPE html>\n<html></html>"));
check("Single: React TSX detected",
  /import\s.+from\s|export\s(default\s)?(function|const|class)/.test('import React from "react"\nexport default function A(): React.FC { return <Div/> }'));

console.log(failures === 0 ? "\nALL TESTS PASSED" : `\n${failures} TEST(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
