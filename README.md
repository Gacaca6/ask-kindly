# Ask Kindly

For animal rescuers. Each day it shows the few people most likely to help again, with a kind message ready to send on WhatsApp.

- **No server.** Your list stays in your browser. The page's own security rules stop it from contacting any other site.
- **Nothing is sent by itself.** You read the message, change it, and press send in WhatsApp.
- **Reads messy lists.** Notes, WhatsApp chats, bank statements, CSV and Excel files. Anything unclear is shown to you, never guessed.
- **English and Bahasa Melayu.** The Malay has not been checked by a native speaker yet.

## Try it
**https://gacaca6.github.io/ask-kindly/** opens on a sample list of invented people. Or run it yourself:
```
python -m http.server 8095 --directory app
```
Open http://localhost:8095.

## How it chooses
A formula using twelve facts from gift dates and amounts (or two, for people with up to three gifts). It weighs how likely a person is to give and how much equally. It was learned from 95,412 real donors to a US charity (KDD Cup 1998, CC BY 4.0, doi 10.24432/C5401H) and tested on 96,367 others.

| People on the list | Gave: chance | Gave: most recent givers | Gave: Ask Kindly | Money per message: chance | Ask Kindly |
|---|---|---|---|---|---|
| 20 | 5.0% | 6.6% | **7.3%** | $0.79 | **$1.12** |
| 50 | 5.0% | 7.5% | **8.4%** | $0.77 | **$1.42** |
| 100 | 5.0% | 8.6% | **9.5%** | $0.78 | **$1.69** |
| 200 | 5.2% | 9.6% | **11.1%** | $0.81 | **$2.00** |

When writing to the first three people, from 20,000 simulated lists of each size drawn from the unseen donors. The gain shrinks after the first days: over 30 messages from a list of 60 it was 1.7 gifts against 1.5 by chance. These were letters in 1997, not WhatsApp messages, so real results will differ.

Full analysis, with the cases where it does not help: `notebook/ask-kindly.ipynb`. Earlier steps, including the first version that chased only the money: `research/`.

## Tests
```
node --test app/*.test.mjs
```
`test-files/walkthrough.js` goes through the whole app like a person would. GitHub runs it on a virtual Android phone and iPhone for every change (`.github/workflows/phones.yml`).

Built with Claude Code. Photo credits: `app/pets/CREDITS.md`. Code: MIT.
