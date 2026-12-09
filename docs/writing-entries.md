# Writing bingo entries

The game is "human bingo": players find a person who matches each square and
write that person's name in it. Good entries get people talking to someone new.

Default entries live in `src/assets/entry-groups.json`. They're drafted in a
shared Google Sheet first (ask the maintainer for the link). Its **Entry**
column is the text, and its **Theme** column maps to the entry group (for
example `CascadiaJS`, `Fingerprint`, `INTDEV`). Collaborators edit the sheet, so
compare the sheet and the JSON before changing either.

## Length limits

Each square fits 3 lines of text plus room to write a name. `useResizeText`
starts at 16px and shrinks the text until it fits, down to 10px. Keep entries
short enough that nothing renders below **13px**, the smallest size that reads
comfortably on a printed card.

|                  | Aim for     | Hard max | Why                                                                                                                                                                                                           |
| ---------------- | ----------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Total characters | 30 or fewer | 40       | 26 or fewer always renders at 16px. 27 to 35 renders at 13 to 16px. Above 35 can drop to 11px, depending on where lines break.                                                                                |
| Longest word     | 10 or fewer | 13       | 8 or fewer never shrinks. Wide words with capitals shrink sooner: "WebAssembly" (11) renders at 13px and "FingerprintJS" (13) at 14px. Above 15 wide letters, a word can't fit even at 10px and gets clipped. |

`test/entries.test.ts` enforces the hard limits on the default entries.

These limits come from measuring rendered font sizes for test phrases of 20 to
70 characters and single words of 6 to 18 letters in Chromium (production
build, 5x5 grid, human bingo on). Line breaks matter more than the exact count,
so always check the preview. To find the smallest rendered size, run this in
the browser console:

```js
Math.min(
	...[...document.querySelectorAll(".cell-text")].map((el) =>
		parseFloat(getComputedStyle(el).fontSize),
	),
);
```

## Tips

- Make each entry something you can find by asking one person ("Has spoken at
  CascadiaJS"), not opinions that everyone shares.
- Mix easy and rare entries. A card full of rare entries is hard to finish.
- Include a few entries for people who don't write code, so everyone can play.
- Shorten with tighter verbs ("Has used" rather than "Has had experience
  using"), drop filler words, and avoid parentheses.
- Use consistent names: **SeattleJS** (capital S), **CascadiaJS**,
  **Fingerprint** (the company) and **FingerprintJS** (the library), and
  **INTDEV** (all caps, as on internet.dev).
- Entries must be unique across all groups. Duplicates are dropped with a
  warning.

## Sponsor groups

Each sponsor has its own entry group with exactly 2 squares per board (min and
max of 2), and the sponsor's logo as a badge (`public/sponsors/`). Giving every
sponsor the same count keeps them evenly represented, however many entries each
has. A group needs at least as many entries as its minimum. Use 5 or more so
boards vary.
