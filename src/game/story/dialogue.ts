import type { CharacterId } from '../levels/types';

export type Mood = 'normal' | 'happy' | 'worried';

export interface Line {
  who: CharacterId;
  text: string;
  mood?: Mood;
}

export const CHARACTERS: Readonly<Record<CharacterId, { name: string; color: string }>> = {
  pim: { name: 'Pim', color: '#ffd23f' },
  flick: { name: 'Flick', color: '#ff7b54' },
  moss: { name: 'Moss', color: '#9ccf6a' },
  wren: { name: 'Wren', color: '#7fc8f8' },
};

const pim = (text: string, mood?: Mood): Line => ({ who: 'pim', text, mood });
const flick = (text: string, mood?: Mood): Line => ({ who: 'flick', text, mood });
const moss = (text: string, mood?: Mood): Line => ({ who: 'moss', text, mood });
const wren = (text: string, mood?: Mood): Line => ({ who: 'wren', text, mood });

/**
 * The whole script. Pim climbs the smallest mountain in the world, carrying
 * Flick, a nervous ember who lives in Pim's lantern and says every worry out
 * loud.
 */
export const DIALOGUE: Readonly<Record<string, readonly Line[]>> = {
  campIntro: [
    moss('Well now. Another climber, come all this way for Pebble Peak?'),
    pim('Is it true? The smallest mountain in the whole world?'),
    moss('Smallest there is. Five stops from the beach to the top, if you count generously.', 'happy'),
    moss('But folks say whoever reaches the summit gets to see something they need to see.'),
    pim('Then I want to see it. How hard can a tiny mountain be?', 'happy'),
    moss('Ha! Take my map. Walk the paths, and mind the little critters. They nibble.', 'happy'),
  ],
  campAgain: [
    moss('Back already? The peak is not going anywhere. Neither am I.', 'happy'),
    moss('Some spots on that mountain have two ways out. Keep your eyes open for odd keys.'),
  ],
  campAfterSwitch: [
    moss('Felt the whole island hum just now. Somebody pressed the old blue switch, eh?', 'happy'),
    moss('Those dotted blocks up on the ridge ought to hold your weight now.'),
  ],
  campFinished: [
    moss('So. You saw it, then.', 'happy'),
    pim('I did. It was bigger than I thought.', 'happy'),
    moss('They always are, from the top.', 'happy'),
  ],

  meadowIntro: [
    flick('Psst. Pim. You know this is a little silly, right?', 'worried'),
    pim('Flick! You are awake.', 'happy'),
    flick('A whole trip, just to climb the tiniest mountain in the world. People are going to laugh.', 'worried'),
    pim('Then they can laugh from down here. We are going up.'),
  ],
  cliffsIntro: [
    flick('Okay, these cliffs are steep. Steep for a small mountain, I mean.', 'worried'),
    flick('What if your hands get tired halfway up?'),
    pim('Then I will find a ledge and rest. One handhold at a time.'),
  ],
  wrenCliffs: [
    wren('Oh! Hello! Are you climbing too? I came up to sketch the view.', 'happy'),
    wren('...Except I got stuck. It is a lot taller than it looks from the beach, huh?', 'worried'),
    pim('Everything is taller than it looks, when you are standing at the bottom.'),
    wren('Ha. True! Oh, I saw an old key glinting near the top of these cliffs.', 'happy'),
    wren('There must be a hidden door somewhere around here. Maybe it leads somewhere secret!'),
  ],
  grottoIntro: [
    flick('A secret cave? On a mountain this small?', 'worried'),
    flick('...Okay. That is actually kind of amazing.', 'happy'),
    pim('See? Small places can hold big surprises.', 'happy'),
  ],
  switchPressed: [
    flick('Whoa! Did you feel that? The whole mountain just went CLUNK.', 'happy'),
    pim('Every dotted block on the island should be solid now. Let us go see!', 'happy'),
  ],
  ridgeIntro: [
    flick('It is so cold up here, Pim. Your hands are shaking.', 'worried'),
    pim('That is just the wind.'),
  ],
  ridgeFlick: [
    flick('Pim... what if we get to the top and there is nothing there?', 'worried'),
    flick('Just a rock. A tiny rock. And we came all this way for it.', 'worried'),
    pim('Then we will have climbed a rock, together. That is not nothing.'),
    flick('...You always say stuff like that.'),
  ],
  summitIntro: [
    flick('Pim! The fog! It is rising up the mountain after us!', 'worried'),
    flick('We have to go back down. We are too small for this!', 'worried'),
    pim('No. We go up. Hold on tight, Flick, and do not look down.'),
  ],
  summitEnd: [
    pim('We made it. This is the very top.', 'happy'),
    flick('Told you. It is just a rock. A rock the size of a bench.', 'worried'),
    pim('Flick. Look down.'),
    flick('...Oh.'),
    flick('The whole island. The sea. The camp. Moss is waving. And that is Wren, sketching us!', 'happy'),
    flick('Pim, I am sorry. I kept saying this was silly.'),
    flick('I think I was scared we were too small for it. Too small for anything.', 'worried'),
    pim('We were exactly big enough.', 'happy'),
    flick('...Yeah. Yeah, we were.', 'happy'),
  ],
};
