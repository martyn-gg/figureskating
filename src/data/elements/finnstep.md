---
name: Finnstep
kind: dance
summary: "A crisp, light quickstep with hops and toe steps, a slide into a full stop, and a passage danced on the spot."
aliases: []
sourceUrl: https://usfigureskating.org/documents/2026/8/13/2026-27_Rulebook.pdf
# 64 beats at 104 a minute is 36.9 seconds, which the timing chart gives; the rulebook's page prints 38.
dance:
  rhythm: Quickstep
  meter: "2/4"
  bpm: 104
  patternSeconds: 37
  hold: "open, then partial outside from step 13, hand-in-hand from step 21, open from step 23, with a stop at step 33 and several changes after it"
  sameSteps: false
  chart:
    - { n: "1", hold: "Open", lead: "XB-RF", follow: "XB-RF", beats: "0.5" }
    - { n: "2", lead: "LF", follow: "LF", beats: "0.5" }
    - { n: "3", lead: "RF", follow: "RF", beats: "0.5" }
    - { n: "4", lead: "XB-LF", follow: "XB-LF", beats: "0.5" }
    - { n: "5", lead: "R Toe Pick", follow: "R Toe Pick", beats: "0.5" }
    - { n: "6", lead: "L Toe Pick Ch", follow: "L Toe Pick Ch", beats: "0.5" }
    - { n: "7", lead: "RF/Hop", follow: "RF/Hop", beats: "0.5+0.5" }
    - { n: "8", lead: "LF/Hop", follow: "LF/Hop", beats: "0.5+0.5" }
    - { n: "9", lead: "RF/Hop", follow: "RF/Hop", beats: "0.5+0.5" }
    - { n: "10", lead: "LFO", follow: "LFO", beats: "0.5" }
    - { n: "11", lead: "RFI-Pr", follow: "RFI-Pr", beats: "0.5" }
    - { n: "12a", lead: "LFO", follow: "LFO-Tw 1 1/2", beats: "0.5", note: "the follow's twizzle lasts 0.5+0.5, under the lead's 12b" }
    - { n: "12b", lead: "RFI-Ch", beats: "0.5" }
    - { n: "13", hold: "Partial outside", lead: "LFO", follow: "RBO", beats: "0.5" }
    - { n: "14", lead: "RFI", follow: "LBI-Pr", beats: "0.5" }
    - { n: "15", lead: "LFO3/Hop", follow: "RBO/Hop", beats: "0.5+0.5" }
    - { n: "16", lead: "RBO", follow: "LFO", beats: "0.5" }
    - { n: "17", lead: "LBI-Pr", follow: "RFI-Pr", beats: "0.5" }
    - { n: "18", lead: "RBO/Hop", follow: "LFO3/Hop", beats: "0.5+0.5" }
    - { n: "19a", hold: "Outside", lead: "LFI", follow: "Wd-RBI3/RFO/RFO-Br/RBI/Hop", beats: "0.5+0.5+1+1", leadBeats: "1" }
    - { n: "19b", lead: "RFO", beats: "0", leadBeats: "1" }
    - { n: "20", lead: "XB-LFI", follow: "XB-LBO", beats: "1", leadBeats: "2" }
    - { n: "21", hold: "Hand-in-hand after the twizzle", lead: "RFO-Sw3/RBI Tw 1/RBI", follow: "XF-RBI/RBI Tw 1 1/2/RFO", beats: "1+1+1", leadBeats: "0.5+1+0.5+1" }
    - { n: "22", hold: "No hold", lead: "LBO3", follow: "LFI", beats: "1", leadBeats: "0.5+0.5" }
    - { n: "23", hold: "Open", lead: "RFO", follow: "RFO", beats: "1" }
    - { n: "24", lead: "LFI-Pr", follow: "LFI-Pr", beats: "1" }
    - { n: "25", lead: "R Toe Pick", follow: "R Toe Pick", beats: "0.5" }
    - { n: "26", lead: "L Toe Pick Ch", follow: "L Toe Pick Ch", beats: "0.5" }
    - { n: "27", lead: "RFI", follow: "RFI", beats: "1" }
    - { n: "28", lead: "LFO", follow: "LFO", beats: "0.5" }
    - { n: "29", lead: "RFI-Ch", follow: "RFI-Ch", beats: "0.5" }
    - { n: "30", lead: "LFO", follow: "LFO", beats: "1" }
    - { n: "31", lead: "RFI-Pr", follow: "RFI-Pr", beats: "1" }
    - { n: "32", lead: "LFO Sw-ClSSt", follow: "LFO Sw-ClSSt", beats: "3" }
    - { n: "33a", hold: "Changing, into a stop", lead: "RBI OpCSt", follow: "RBI/RBO/RBO Tw 1 1/2/RFI", beats: "1", note: "the follow's step lasts 2+1+1+2, under the lead's 33b and 33c; both slide into a stop" }
    - { n: "33b", lead: "LFI", beats: "1" }
    - { n: "33c", lead: "RFI/RFI Tw 1/RFI", beats: "1+1+2" }
    - { n: "34", hold: "Kilian, arms extended; on the spot", lead: "L Toe Pick Hop", follow: "L Toe Pick Hop", beats: "1" }
    - { n: "35", lead: "R Toe Pick", follow: "R Toe Pick", beats: "1" }
    - { n: "36", lead: "L Toe Pick", follow: "L Toe Pick", beats: "0.5" }
    - { n: "37a", hold: "Partial outside", lead: "R Toe Pick Hop", follow: "R Toe Pick Hop", beats: "0.5", note: "the follow turns on the pick to face the lead" }
    - { n: "37b", lead: "R Toe Pick Hop", follow: "R Toe Pick Hop", beats: "0.5" }
    - { n: "37c", lead: "R Toe Pick Hop", follow: "R Toe Pick Hop", beats: "0.5" }
    - { n: "38", lead: "XB-L Toe Pick", follow: "XB-L Toe Pick", beats: "0.5" }
    - { n: "39", lead: "R flat, stationary", follow: "R flat, stationary", beats: "0.5" }
    - { n: "40", lead: "XB-L Toe Pick", follow: "XB-L Toe Pick", beats: "0.5" }
    - { n: "41", lead: "R flat, stationary", follow: "R flat, stationary", beats: "0.5" }
    - { n: "42", lead: "R and L, stationary", follow: "R and L, stationary", beats: "0.5" }
    - { n: "43", hold: "Open", lead: "L Toe Pick Hop", follow: "L Toe Pick Hop", beats: "0.5" }
    - { n: "44", lead: "RFO", follow: "RFO", beats: "0.5" }
    - { n: "45", lead: "LFI-Ch", follow: "LFI-Ch", beats: "0.5" }
    - { n: "46", lead: "RFO", follow: "RFO", beats: "1" }
    - { n: "47", lead: "LFI OpCSt", follow: "LFI", beats: "1" }
    - { n: "48", hold: "Partial outside", lead: "RBI", follow: "RFO", beats: "0.5" }
    - { n: "49", lead: "LBO", follow: "LFI", beats: "0.5" }
    - { n: "50", lead: "RBI", follow: "RFO", beats: "0.5" }
    - { n: "51a", hold: "Open", lead: "LFO", follow: "XB-LFI", beats: "0.25", note: "the follow's step lasts 0.5, under the lead's 51b" }
    - { n: "51b", lead: "XB-RFI", beats: "0.25" }
    - { n: "52", lead: "LFI Hop OpCSt", follow: "RFI Hop OpCSt", beats: "0.5" }
    - { n: "53", hold: "Hand-in-hand, side by side", lead: "RBI", follow: "LBI", beats: "0.5" }
    - { n: "54", hold: "Changing sides", lead: "LFI ClSSt", follow: "RFI ClSSt", beats: "0.5" }
    - { n: "55", lead: "RBO", follow: "LBO", beats: "0.5" }
    - { n: "56", lead: "XF-LBI/Hop", follow: "XF-RBI/Hop", beats: "0.5+0.5" }
    - { n: "57", lead: "RFO", follow: "LFO", beats: "0.5" }
    - { n: "58", lead: "XB-LFI", follow: "XB-RFI", beats: "0.5" }
    - { n: "59", lead: "RFI Hop OpCSt", follow: "LFI Hop OpCSt", beats: "0.5" }
    - { n: "60", lead: "LBI", follow: "RBI", beats: "0.5" }
    - { n: "61", hold: "Changing sides", lead: "RFI ClSSt", follow: "LFI ClSSt", beats: "0.5" }
    - { n: "62", lead: "LBO", follow: "RBO", beats: "0.5" }
    - { n: "63a", lead: "XF-RBI/RBI-Br/RFO-Hop", follow: "XF-LBI", beats: "0.5", leadBeats: "1+0.5+0.5" }
    - { n: "63b", follow: "RFO/Hop", beats: "1+0.5" }
    - { n: "64", hold: "Kilian", lead: "LFI XB-ClSSt", follow: "LFI XB-ClSSt", beats: "2" }
    - { n: "65", lead: "RBO3/RFI Tw 1 1/2", follow: "RBO3/RFI Tw 1 1/2", beats: "1+1+1.5" }
    - { n: "66", hold: "Open", lead: "LFO", follow: "LFO", beats: "0.25" }
    - { n: "67", lead: "RFI-Ch", follow: "RFI-Ch", beats: "0.25" }
    - { n: "68", lead: "LFO", follow: "LFO", beats: "0.5" }
    - { n: "69", lead: "RFI-Pr", follow: "RFI-Pr", beats: "0.5" }
    - { n: "70", lead: "LFO", follow: "LFO", beats: "1" }
verified:
  checked: false
  soft:
    on: 2026-12-23
    sources:
      - https://krigorstudio.com/timing-chart-for-skaters-choice
    note: "tempo, 64 beats and 37 seconds to a pattern agree with a coach's published timing chart; the rulebook prints 38 seconds"
---

The Finnstep is a ballroom quickstep on ice, and U.S. Figure Skating wants it light, upright and a
little comic. Timing matters more than anything else: the accent falls at the very start of each
beat, and crisp little steps are set against long, deep edges.

The opening runs straight across the rink on hops and toe steps. After it come two sets of twizzles
turned by both partners at once, and the second set slides into a full stop.

Then the dance stays where it is. Steps 34 to 42 are tapped, hopped and stepped on the spot, so the
drawing shows them as points. Off it goes again with the partners changing sides, hand in hand,
and it finishes on a back three into a twizzle.

British Ice Skating lists it at Gold Star, one of five dances to choose from. US Figure Skating
tests it at International level.
