---
name: Austrian Waltz
kind: dance
summary: "A light, travelling Viennese waltz of three turns in hold, with twizzles under the arm and a passage danced back to back."
aliases: []
sourceUrl: https://usfigureskating.org/documents/2026/8/13/2026-27_Rulebook.pdf
# The rulebook prints 49 seconds for a pattern. Its step chart, and its own prose bar by bar, come to
# 144 beats, which is 48 seconds at 180 a minute.
dance:
  rhythm: Waltz
  meter: "3/4"
  bpm: 180
  patternSeconds: 48
  hold: "Kilian, closed from step 5, Kilian from step 10, then closed, crossed foxtrot, back to back and high Kilian in turn"
  sameSteps: false
  chart:
    - { n: "1", hold: "Kilian", lead: "LFO3", follow: "LFO3", beats: "2+1", note: "both step briefly onto RBO after count 3" }
    - { n: "2", lead: "LFO", follow: "LFO", beats: "2" }
    - { n: "3", lead: "RFI-Ch", follow: "RFI-Ch", beats: "1" }
    - { n: "4a", lead: "LFI", follow: "LFI", beats: "2", note: "the follow's step lasts 3, under the lead's 4b" }
    - { n: "4b", lead: "XB-RFO", beats: "1" }
    - { n: "5", hold: "Closed", lead: "XF-LFO-Sw", follow: "RFI3-Sw", beats: "2+1+3", leadBeats: "6" }
    - { n: "6", lead: "RFO3", follow: "LBO", beats: "3", leadBeats: "2+1" }
    - { n: "7a", lead: "LBO", follow: "RFO3/RBIO Tw 1", beats: "3", note: "the follow's step lasts 2+4+2+1, under the lead's 7b and 7c" }
    - { n: "7b", lead: "RFO", beats: "3" }
    - { n: "7c", lead: "CR-LFO3", beats: "2+1" }
    - { n: "8", lead: "RBO", follow: "LFO", beats: "3" }
    - { n: "9a", lead: "LFO-Sw", follow: "RFI3-Sw", beats: "2+1+3", leadBeats: "6", note: "the follow steps briefly XB-LBO after count 6" }
    - { n: "9b", lead: "CR-RFO-Sw", follow: "XF-RBI3-Sw", beats: "2+1+3", leadBeats: "6" }
    - { n: "10", hold: "Kilian", lead: "LFO3", follow: "LFO3", beats: "2+1", note: "both step briefly onto RBO after count 3" }
    - { n: "11", lead: "LFO", follow: "LFO", beats: "3" }
    - { n: "12a", lead: "CR-RFO", follow: "CR-RFO3", beats: "2", note: "the follow's three lasts 2+1, under the lead's 12b, then a brief LBO" }
    - { n: "12b", hold: "Closed, right arms extended", lead: "LFI-Ch", beats: "1" }
    - { n: "13a", lead: "RFO3-Sw", follow: "RFO", beats: "3", leadBeats: "3+3" }
    - { n: "13b", follow: "XB-LFI Tw", beats: "2+1", note: "a twizzle-like motion" }
    - { n: "14", lead: "LBO", follow: "RFO", beats: "3" }
    - { n: "15", lead: "RBO", follow: "CR-LFO3", beats: "2+1", leadBeats: "3" }
    - { n: "16", lead: "LFO3", follow: "RBO", beats: "3", leadBeats: "2+1" }
    - { n: "17", lead: "RBO", follow: "LFO", beats: "3" }
    - { n: "18", lead: "CR-LBO", follow: "CR-RFO3", beats: "2+1", leadBeats: "3", note: "the follow steps briefly onto LBO after count 6" }
    - { n: "19", hold: "Crossed foxtrot", lead: "RFO3", follow: "RFO3", beats: "2+1" }
    - { n: "20", lead: "LBO", follow: "LBO", beats: "3" }
    - { n: "21a", hold: "Back to back", lead: "XB-RBO", follow: "RFO-Rk/RBO", beats: "1+4", leadBeats: "3", note: "the follow touches the left foot down before the RBO" }
    - { n: "21b", lead: "LFO", follow: "XB-LBO", beats: "1", leadBeats: "3" }
    - { n: "22", hold: "Closed to high Kilian", lead: "CR-RFO-Sw", follow: "XF-RBI3-Sw", beats: "1+2+3", leadBeats: "6" }
    - { n: "23a", hold: "Closed, right arms extended", lead: "LFI3-Sw", follow: "LFI3", beats: "1+1", leadBeats: "1+1+4" }
    - { n: "23b", follow: "RFO", beats: "4" }
    - { n: "24", lead: "RBO", follow: "LFO3", beats: "2+1", leadBeats: "3" }
    - { n: "25", lead: "LFO3", follow: "RBO", beats: "3", leadBeats: "2+1" }
    - { n: "26", lead: "RBO-Sw", follow: "LFO-Sw", beats: "6" }
    - { n: "27", lead: "LFO", follow: "RFI-Tw 1 1/2/RBO", beats: "2+1+3", leadBeats: "6" }
    - { n: "28", lead: "RFO", follow: "LBO-Tw 1/LBO", beats: "2+1+3", leadBeats: "6" }
    - { n: "29", lead: "LFO3", follow: "RBO", beats: "3", leadBeats: "2+1" }
    - { n: "30", lead: "RBO", follow: "LFO3", beats: "2+1", leadBeats: "3" }
    - { n: "31a", lead: "LFO3", follow: "RBO", beats: "2", note: "the lead turns the three after count 2" }
    - { n: "31b", lead: "RBO", follow: "LFO3", beats: "0.5+0.5", leadBeats: "1" }
    - { n: "32", lead: "LFO", follow: "RBO", beats: "3" }
    - { n: "33", lead: "CR-RFO3", follow: "LBO", beats: "3", leadBeats: "2+1" }
    - { n: "34a", lead: "LBO", follow: "RFO3/RBI3", beats: "3", note: "the follow's step lasts 2+3+1, under the lead's 34b" }
    - { n: "34b", hold: "Kilian", lead: "RFO", beats: "3" }
    - { n: "35", lead: "XB-LFI", follow: "XB-LFI", beats: "2" }
    - { n: "36", lead: "RFI", follow: "RFI", beats: "1" }
verified:
  checked: false
  soft:
    on: 2026-12-23
    sources:
      - https://krigorstudio.com/timing-chart-for-skaters-choice
    note: "tempo agrees with a coach's published timing chart, and so does the length of 24 bars of six; that chart and the rulebook both print a second more than the step chart adds up to"
---

The Austrian Waltz has the lightness of a Viennese waltz with more room in it. U.S. Figure Skating
asks for strongly curved edges, a deep bend of the skating knee and wide movements of the arms and
free legs.

It begins in Kilian hold with a quick three turn for both, then closes up for a run of threes and
the follow's first twizzle, turned under the lead's arm. In the middle the partners let go in front
and pass back to back, one arm each above the head. Two more twizzles follow, turned in opposite
directions, and then the walk-around threes, where the couple stay facing and turn about one axis.

The knee is the clue to the threes: bend for two beats, rise on the third, and turn as it rises.

British Ice Skating lists it at Gold Star, one of five dances to choose from. US Figure Skating
tests it at International level.
