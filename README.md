# Short Deck (6+) Hold'em Starting Hand Equity Dataset

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25245080.svg)](https://doi.org/10.5281/zenodo.25245080)

Preflop all-in equity of all **81 Short Deck (6+ Hold'em) starting hands** against 1, 2, 3 and 5 random opponents (2-, 3-, 4- and 6-handed), **14 exact head-to-head matchups**, and the exact **5-card and 7-card hand-category frequencies** of a 36-card deck.

- 5,000,000 simulated deals per starting hand (405 million in total)
- Head-to-head matchups and hand frequencies are full enumerations, not samples
- Open data (CC BY 4.0) with the simulator that produced it (MIT)

繁體中文說明在下方 → [中文](#短牌6-起手牌勝率資料集)

Interactive versions: [Short Deck equity table (zh-TW)](https://xpoker.com.tw/news/short-deck-equity/) · [Short Deck equity calculator](https://xpoker.com.tw/short-deck-calculator/)

## Rules used

- 36-card deck: the 2s, 3s, 4s and 5s are removed (6 through A remain)
- Hand ranking, high to low: straight flush > four of a kind > **flush > full house** > straight > three of a kind > two pair > pair > high card
- A straight beats three of a kind
- A-6-7-8-9 is a straight (the lowest one); A also makes the top straight 10-J-Q-K-A

Some rooms rank three of a kind above a straight. These numbers do **not** apply to that variant.

## Files

| File | Contents |
| --- | --- |
| `data/short-deck-starting-hand-equity.csv` | 81 starting hands: equity and rank at 2, 3, 4 and 6 players, heads-up tie rate, trials |
| `data/short-deck-matchups.csv` | 14 classic matchups (AA vs KK, AKo vs QQ, …) with win / win / tie over every possible board |
| `data/short-deck-hand-frequencies.csv` | Number and share of each hand category, 5 cards (C(36,5) = 376,992) and best 5 of 7 cards (C(36,7) = 8,347,680) |
| `data/short-deck-equity.json` | Raw output of the simulator (all of the above) |
| `scripts/short-deck-sim.mjs` | The simulator / enumerator (Node.js, worker threads) |

### `short-deck-starting-hand-equity.csv` columns

| Column | Meaning |
| --- | --- |
| `hand` | Hand class: `AA` pair, `AKs` suited, `AKo` offsuit (T = 10) |
| `kind` | `pair`, `suited` or `offsuit` |
| `combos` | Number of card combinations in the class (6, 4 or 12) |
| `equity_2p_pct` … `equity_6p_pct` | Equity in percent against 1, 2, 3 and 5 random hands |
| `rank_2p` … `rank_6p` | Rank among the 81 hands at that table size (1 = best) |
| `tie_2p_pct` | Share of heads-up deals that end in a split pot |
| `trials_*` | Deals simulated for that column |

**Equity** = the share of the pot a hand wins on average when every player stays to showdown. An outright win counts 1, a two-way split 1/2, a three-way split 1/3, and so on.

## Key results

| Hand | Heads-up | 3-handed | 4-handed | 6-handed |
| --- | ---: | ---: | ---: | ---: |
| AA | 73.0% | 56.1% | 44.9% | 31.1% |
| KK | 68.9% | 50.9% | 39.6% | 27.2% |
| QQ | 66.3% | 47.5% | 36.3% | 24.7% |
| AKs | 61.1% | 44.5% | 34.8% | 24.0% |
| JTs | 56.9% | 41.3% | 33.1% | 24.6% |

- Weakest hand heads-up: 76o (about 35%).
- Suited connectors gain the most as the table fills up: JTs is 18th heads-up and 4th six-handed.
- AKo vs QQ is close to a coin flip: 51.0% vs 48.0% (exact, all 201,376 boards).
- Best 5 of 7 cards: two pair 37.8%, pair 27.8%, straight 14.0%, full house 7.6%, three of a kind 7.3%, flush 2.1%.

See the CSV files for every hand and matchup.

## Method

- Cards are encoded as `rank * 4 + suit`. The evaluator returns a packed score `category * 16^5 + kickers` and checks the flush before the full house, as the rules above require.
- Starting-hand equity is Monte Carlo with a seeded xorshift RNG per worker: 2,000,000 deals heads-up and 1,000,000 deals for each of 3, 4 and 6 players. 95% margin of error is about ±0.06 percentage points heads-up and about ±0.1 points for the other columns. Hands closer than that (for example QQ and JTs six-handed) should be treated as tied.
- Head-to-head matchups enumerate every remaining board (C(32,5) = 201,376) for the exact suits listed; other suit combinations of the same hands give slightly different numbers.
- Run it yourself: `node scripts/short-deck-sim.mjs` (about one minute on a multi-core CPU). Output goes to `data/short-deck-equity.json`.

### Validation

- The 5-card category counts match the known totals for a 36-card deck (flush 480, full house 1,728, straight flush 24, total 376,992).
- AA vs KK was recomputed with a separately written Python evaluator: identical result (73.59% / 25.08% / 1.33% tie).
- Cross-check against the independent [HoldemForge/poker-starting-hand-equity](https://github.com/HoldemForge/poker-starting-hand-equity) Short Deck data (same rules): over all 324 hand × table-size values the mean absolute difference is 0.04 percentage points and the largest is 0.15, within the sampling error of both datasets.

## Citation

```
純魚樂 (Chun Yu Le). (2026). Short Deck (6+) Hold'em Starting Hand Equity Dataset (Version 1.0) [Data set]. Zenodo. https://doi.org/10.5281/zenodo.25245080
```

A `CITATION.cff` file is included, so GitHub's "Cite this repository" button gives APA and BibTeX.

## License

- Data and documentation: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Use it anywhere, including commercially; please credit "純魚樂 (xpoker.com.tw)" and link to this repository or the [equity table](https://xpoker.com.tw/news/short-deck-equity/).
- Code (`scripts/`): MIT.

Found an error? Open an issue.

---

## 短牌（6+）起手牌勝率資料集

6+ 短牌（Short Deck Hold'em）全部 **81 種起手牌**，對 1、2、3、5 手隨機牌（2、3、4、6 人桌）的翻牌前全下勝率；**14 組經典對決**的精算結果；以及 36 張牌 **5 張與 7 張的牌型出現機率**。

- 每種起手牌模擬 500 萬局，81 種合計 4.05 億局
- 經典對決和牌型機率是窮舉全部組合，不是抽樣
- 資料用 CC BY 4.0 授權，產生資料的程式用 MIT 授權

網頁版：[短牌勝率表](https://xpoker.com.tw/news/short-deck-equity/)（含圖表與說明）· [短牌勝率計算器](https://xpoker.com.tw/short-deck-calculator/)（自己選牌算）

### 規則

- 拿掉 2、3、4、5，只用 36 張牌
- 牌型由大到小：同花順 > 四條 > **同花 > 葫蘆** > 順子 > 三條 > 兩對 > 一對 > 高牌
- 順子大於三條；A-6-7-8-9 是最小的順子

有些平台的短牌把三條排在順子前面，這份資料不適用那種規則。

### 「勝率」怎麼算

所有人都打到攤牌時，這手牌平均能拿到多少比例的底池。獨贏算 1，兩人平分算 1/2，三人平分算 1/3。

### 主要結果

- A-A 單挑約 73.0%，6 人桌約 31.1%，都是第一名。
- 人越多，同花連張越值錢：J-10 同花單挑排第 18，6 人桌升到第 4。
- A-K 不同花對 Q-Q 約 51.0% 比 48.0%，幾乎是五五波。
- 七張牌最常成兩對（37.8%），其次是一對（27.8%）、順子（14.0%）；同花只有 2.1%，所以同花比葫蘆大。

### 引用

```
純魚樂（2026）。短牌（6+）起手牌勝率資料集（版本 1.0）。Zenodo。https://doi.org/10.5281/zenodo.25245080
```

### 授權

資料與說明文件採 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.zh-hant)：可以自由使用、轉載、商用，請註明「純魚樂（xpoker.com.tw）」並附上本專案或[短牌勝率表](https://xpoker.com.tw/news/short-deck-equity/)的連結。程式碼（`scripts/`）採 MIT 授權。

發現錯誤請開 Issue。
