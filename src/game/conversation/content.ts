import type { Interest, Personality } from './personas'

/**
 * Everything people say in the park. Lines are grouped by what they are about (the visitor's
 * interest) and by intent, so the engine can mix them freshly for every encounter.
 */

export interface InterestLines {
  /** What they open with: `warm` for open people, `plain` for guarded or hurried ones */
  openers: { warm: string[]; plain: string[] }
  /** A genuinely curious question about what they are doing */
  ask: string[]
  /** Sharing something of your own that connects */
  relate: string[]
  /** A question about this topic, used when it is not what they are actually into */
  offTopic: string
  /** Their answer once they warm up: open to a drink */
  revealOpen: string[]
  /** Their answer once they warm up: friendly, but not looking for anything */
  revealPolite: string[]
  /** Bringing the café up through this shared interest */
  bridge: string[]
  /** A natural, specific invitation */
  invite: string[]
}

export const INTEREST_LINES: Record<Interest, InterestLines> = {
  gardening: {
    openers: {
      warm: [
        "Hello! I've just been admiring the tulips by the bridge. Someone really looks after them.",
        "Hi! Do you know what those little purple flowers by the path are? I've been trying to grow them all spring.",
      ],
      plain: ['Oh, hello. Just looking at the flower beds.', 'Hi. I was just having a look at the planters.'],
    },
    ask: ['Do you grow anything yourself?', 'What are you trying to grow at the moment?'],
    relate: [
      'I keep a little patch up by the grocer. The strawberries finally came in this week.',
      "I know the feeling. I've been fussing over a strawberry patch for weeks.",
    ],
    offTopic: 'Do you do much gardening?',
    revealOpen: [
      'Tomatoes, mostly. And I always reward myself with something nice after a morning of weeding.',
      "Herbs. I'm always looking for new ways to use all the mint, honestly.",
    ],
    revealPolite: ['Just a few pots on the balcony. Nothing serious.', 'Oh, a bit of this and that. It keeps me busy.'],
    bridge: [
      'Those strawberries go into the drinks at my matcha cart by the river.',
      'I grow a few things for my matcha cart, actually. Mint, strawberries, a little tea.',
    ],
    invite: [
      "Come by the cart later. I'll make you a strawberry matcha from the patch, and you can tell me what I'm doing wrong.",
      "If you've got ten minutes, the cart's just past the bridge. I'd love a gardener's opinion on the mint latte.",
    ],
  },
  fashion: {
    openers: {
      warm: [
        "Hi! Sorry, I'm a bit dressed up for the park. I've just come from the vintage market.",
        'Hello! I love that apron, by the way. Is it linen?',
      ],
      plain: ['Hi. Just cutting through on the way back from the shops.', 'Oh. Hello. Just finished some shopping.'],
    },
    ask: ['Did you find anything good at the market?', 'Where do you usually find your pieces?'],
    relate: [
      "I always end up at that vintage stall too. This apron's from there, actually.",
      "I'm hopeless with clothes, but the apron's handmade. A friend dyed it with matcha.",
    ],
    offTopic: "I love your jacket. Where's it from?",
    revealOpen: [
      'A gorgeous scarf. Now I need somewhere cute to sit and show it off.',
      'Mostly second-hand. I like places with a bit of character, you know?',
    ],
    revealPolite: ["Just a few basics. I'm heading home in a minute.", 'Oh, here and there. Nothing exciting.'],
    bridge: [
      'My cart has a bit of a look too: lanterns, linen banners. People come for the photos as much as the drinks.',
      'I run the matcha cart by the river. The drinks come out bright green. Very photogenic.',
    ],
    invite: [
      "Swing by the cart. The green would look great with that scarf, and the first cup's on me.",
      "Come and see the cart when you're done. Prettiest drink in the park, I promise.",
    ],
  },
  food: {
    openers: {
      warm: [
        "Hi! You don't know if the bakery on the corner's open, do you? I'm starving.",
        'Hello! Something smells amazing over by the river. Is that you?',
      ],
      plain: ['Hi. Just looking for lunch somewhere.', 'Hello. Just grabbing something on the way.'],
    },
    ask: ['What are you in the mood for?', 'Do you have a favourite spot around here?'],
    relate: [
      'Same. I always get hungry the moment I step into this park.',
      "I've been eating my way along this street for years. The dumpling place is still the best.",
    ],
    offTopic: "Have you eaten yet? There's a great bakery nearby.",
    revealOpen: ['Something sweet, honestly. And a drink to go with it.', "Anywhere I can try something new. I'm a bit of a menu explorer."],
    revealPolite: ["Probably just a sandwich. I'm keeping it simple today.", "I'll just grab something quick at home."],
    bridge: [
      'If you like something sweet, I make a hojicha latte at my cart that goes beautifully with a pastry.',
      'That might be my cart you can smell. I roast the hojicha fresh every morning.',
    ],
    invite: [
      "Come and try the strawberry matcha at the cart. It's basically dessert, and I'll throw in a biscuit.",
      "Pop over to the cart by the bridge. I'll make you something to go with whatever you find.",
    ],
  },
  fitness: {
    openers: {
      warm: ["Phew, hi! Third lap around the river. I'm training for a 10k.", "Hi! Lovely day for a run, isn't it?"],
      plain: ['Hey. Just cooling down.', 'Hi. Mid-run, sorry.'],
    },
    ask: ["How's the training going?", 'How far are you going today?'],
    relate: [
      'I used to run this loop before work. The bridge hill is brutal.',
      'Good on you. I tried running here once. The bridge nearly finished me.',
    ],
    offTopic: 'Out for a run?',
    revealOpen: [
      "Pretty good! Though I'm always hunting for something better than coffee before a run.",
      "Ten more minutes. Then I'm allowed a treat.",
    ],
    revealPolite: ["Fine, thanks. I've got my water, so I'm sorted.", 'Not far. I just like to keep moving.'],
    bridge: [
      'If you need a cool-down drink, I do an iced matcha with coconut at my cart. Lighter than a sports drink.',
      'Matcha is a lovely pre-run drink, actually. Slow energy, no crash. I make it at the cart by the river.',
    ],
    invite: [
      "Stop by the cart after your cool-down. Iced matcha's on me; I'd love to know if it helps.",
      "Come by the cart once you're done. I'll do you an iced one with coconut water.",
    ],
  },
  relaxation: {
    openers: {
      warm: ["Hello! I'm finally having a proper day off. Just wandering.", "Hi! Isn't it peaceful by the water today?"],
      plain: ['Hi. Just taking it slow today.', 'Hello. Enjoying the quiet.'],
    },
    ask: ['What does a perfect day off look like for you?', 'Do you come here often to unwind?'],
    relate: [
      'This is my favourite time of day here, when the light hits the river.',
      "I sit by the river most afternoons. It's the best ten minutes of my day.",
    ],
    offTopic: 'Having a lazy day?',
    revealOpen: ["Something warm, a bench and no emails. That's the dream.", "Whenever I can. I'm trying to slow down this year."],
    revealPolite: ["Just a walk, really. I'll be heading off soon.", 'Now and then. I like to keep it simple.'],
    bridge: [
      "Matcha's my way of slowing down. I make it at the little cart by the river. It's a calm spot.",
      "That's why I put my cart by the river. People come for the drink and stay for the view.",
    ],
    invite: [
      "If you want somewhere slow to sit, come by the cart. I'll make you a warm one and you can watch the water.",
      "Come and have a cup by the river later. No rush; the cart's open till sunset.",
    ],
  },
  tea: {
    openers: {
      warm: ['Hi! Sorry, is that matcha I can smell?', "Hello! I've been trying to find a decent tea place around here for ages."],
      plain: ['Hello. Just out for some air.', 'Hi. Just walking off a cup of tea.'],
    },
    ask: ['What kind of tea do you usually go for?', 'Have you found anywhere good yet?'],
    relate: [
      "I'm a bit of a tea person myself. I've just come from whisking a batch.",
      'I know the feeling. I spent years looking for good matcha around here.',
    ],
    offTopic: 'Are you much of a tea drinker?',
    revealOpen: ["Green, mostly. Good matcha's so hard to find, though.", 'Not yet. Everything I try is too bitter or too sweet.'],
    revealPolite: ['Just a normal cup of tea, really. Nothing fancy.', 'I mostly make it at home. Old habits.'],
    bridge: [
      'I make matcha at the cart by the river, actually. Stone-ground, whisked to order.',
      "That's what my cart's for: proper ceremonial matcha, right here in the park.",
    ],
    invite: [
      "Come and taste it. I'll whisk you a traditional cup and you can judge me honestly.",
      "Come by the cart. I'll make it the proper way, no syrups unless you want them.",
    ],
  },
  work: {
    openers: {
      warm: ['Hi! Escaping my laptop for ten minutes. Deadlines.', "Hello! Just taking a call outside. It's too nice to be indoors."],
      plain: ['Hi. Quick break from work.', "Hello. Sorry, I'm between meetings."],
    },
    ask: ['What are you working on?', 'Do you get to work outside much?'],
    relate: [
      "I know that feeling. Running a cart means I'm never quite off the clock either.",
      'Smart. I do all my planning on that bench. Beats a desk.',
    ],
    offTopic: 'Working from the park today?',
    revealOpen: [
      "A pitch for Friday. I'll need about five more coffees to get through it.",
      "Not enough. I'd love somewhere nicer than my kitchen table.",
    ],
    revealPolite: ["Oh, just spreadsheets. I'll be back at it in a minute.", 'Not really. I should get back, actually.'],
    bridge: [
      'If you need a quiet focus drink, my matcha cart is two minutes away. Calmer than coffee.',
      'I run the matcha cart by the river. Lots of laptops there in the afternoon.',
    ],
    invite: [
      "Bring your laptop by the cart. There's a stool in the shade, and I'll keep the matcha coming.",
      "Come by between meetings. I'll have a cup ready in two minutes, promise.",
    ],
  },
  local: {
    openers: {
      warm: ["Hi! I've just moved to the area. Still figuring out where everything is.", 'Hello! I love how many little shops are popping up around the park.'],
      plain: ['Hi. Just running a few errands.', 'Hello. Picking up a few things from the grocer.'],
    },
    ask: ['How are you finding the neighbourhood so far?', 'Any favourite little shops yet?'],
    relate: [
      'Welcome! The grocer by the plaza is lovely. They know everyone by name.',
      "I'm one of those little shops, actually. Well, a cart. It's a great neighbourhood for it.",
    ],
    offTopic: 'Do you live nearby?',
    revealOpen: ["So far so good! I'm trying to find my regular spots.", "I love it. I'd much rather spend my money at small places."],
    revealPolite: ['Fine, thanks. I mostly keep to myself.', 'Oh, I just go to the supermarket, honestly.'],
    bridge: [
      'I run the matcha cart by the river. I buy everything from the grocer next door.',
      "If you like supporting local, my matcha cart's just across the bridge. Everything's made right there.",
    ],
    invite: [
      "Come and say hello at the cart. First cup's on the house for new neighbours.",
      "Swing by the cart sometime. I'll tell you all the best spots around the park.",
    ],
  },
  wellness: {
    openers: {
      warm: ['Hi! Just finished yoga by the willow. I feel brand new.', "Hello! I'm trying to cut down on coffee, and it's going terribly."],
      plain: ['Hi. Just finished a class.', "Hello. Out for a walk. Doctor's orders."],
    },
    ask: ['How long have you been doing yoga?', 'What are you trying instead of coffee?'],
    relate: [
      'I gave up coffee last year. The first week was rough.',
      'I do a stretch by the river every morning before I open up.',
    ],
    offTopic: 'Are you into yoga at all?',
    revealOpen: ["Herbal teas, mostly. They're just not the same, though.", "A few months. I'm always looking for little healthy habits."],
    revealPolite: ["A while. I've got my routine pretty set.", "Just water. I'm keeping it really simple."],
    bridge: [
      'Matcha helped me quit coffee. Calmer energy. I make it at my cart by the river.',
      'I make matcha at the cart by the river. All the lift, none of the jitters.',
    ],
    invite: [
      "Come and try a cup at the cart. I'll make it unsweetened, and you can see if it helps.",
      "Pop by the cart after your class. I'll do you a calm oat matcha.",
    ],
  },
}

export const GENERIC = {
  hostileOpeners: ['Can I help you with something?', 'Yes?', "Sorry, do I know you?"],
  pleasantry: ["It's a lovely day to be out, isn't it?", 'Hope you’re having a nice afternoon.', 'Beautiful light on the river today.'],
  earlyPitch: [
    'Hi! I run the matcha cart over by the river. Fancy a drink?',
    'Have you tried the matcha cart yet? It’s mine, just over there.',
    'Perfect weather for an iced matcha. I make them just across the bridge.',
  ],
  excuse: ["Sorry, I won't keep you. Enjoy your day!", "Just saying hello. I'll let you get on."],
  probe: [
    'Do you usually treat yourself to something afterwards?',
    'Is there anywhere round here you like to stop for a drink?',
    'What would make the rest of today perfect?',
  ],
  hardSell: [
    "I'll do you twenty percent off if you come now. It's just over there.",
    'You should really come and try one now. They sell out by four.',
  ],
  drift: ['Ha, I know exactly what you mean.', "That sounds really nice. Funny how the park changes with the seasons.", 'Same here, honestly.'],
  offerExit: ["Anyway, I don't want to hold you up.", "I'll let you enjoy the rest of your walk."],
  doorOpen: ["Well, if you're ever passing the cart by the river, come say hi.", "No pressure at all. The cart's by the bridge if you ever fancy it."],
  farewell: ['It was really nice chatting. Enjoy the rest of your day!', 'Lovely to meet you. Take care!'],
  push: ['Honestly, you’d love it. I can walk you over right now.', "Just try one cup. I'm sure you'll change your mind."],
  linger: ['So, what else have you got planned today?', 'Have you seen the garden by the grocer yet?'],
}

/** Short replies when someone is not warming up, by personality */
export const COOL_REPLIES: Record<Personality, string[]> = {
  friendly: ['Oh! Um, okay.', 'Ha. Right, yes.'],
  reserved: ['…Okay.', 'Mm.'],
  busy: ['I really do need to go soon.', "Sorry, I'm a bit pressed for time."],
  curious: ['Huh. Okay.', 'Right…'],
  sceptical: ['Is this going somewhere?', 'Right. And you are…?'],
  enthusiastic: ['Oh. Right!', 'Ha, okay!'],
  indifferent: ['Sure.', 'Cool.'],
  hostile: ["Look, I'm not buying anything.", "I'd rather be left alone, thanks."],
}

/** Polite but uncommitted replies: the "politeness versus interest" tell */
export const NEUTRAL_REPLIES: Record<Personality, string[]> = {
  friendly: ['Oh, that’s nice.', 'Ha, yes. It is lovely.'],
  reserved: ['Mm, yes. It’s nice.', 'It is.'],
  busy: ['Yes. Sorry, I’m a bit pushed for time.', 'Mm-hm. Busy day.'],
  curious: ['Oh yes?', 'Is that so?'],
  sceptical: ['Mm. I suppose.', 'If you say so.'],
  enthusiastic: ['Oh, totally!', 'Ha, I love that.'],
  indifferent: ['Yeah.', 'I guess.'],
  hostile: ['Mm.', 'Fine.'],
}

export const STEP3_LINES = {
  interested: ['Wait, the cart by the bridge? I’ve walked past it so many times!', 'Ooh. The one with the little lanterns?'],
  hesitant: ['Oh, really? Maybe…', 'Huh. I might, I suppose.'],
  notForMe: ['Oh, that’s nice. I’m not really a café person, though.', "Good for you. I don't really drink that sort of thing."],
  opening: ['Honestly? I’d love somewhere nice to sit with a drink.', 'Now you mention it, I could really use a pick-me-up.'],
  closed: ["Not really. I'll just head home after.", 'Nah. I’m good, thanks.'],
  pressured: ['Oh. Um. I’m okay, thanks.', 'I’ll… think about it.'],
  enthusedByPitch: ['Ha! Okay, you’ve got my attention.'],
  staying: ["No, no, I've got a minute!", 'Oh, you’re fine! I’m in no rush.'],
}

export const FAREWELLS = {
  excellent: ["You've sold me. I'm heading over now!", "Right, I'm coming. Save me a cup!"],
  positiveCafe: ['I might just stop by. Lovely to meet you!', "I'll keep an eye out for the lanterns. Bye for now!"],
  positive: ['This was nice. Enjoy your day!', 'Lovely chatting. See you around!'],
  respectful: ['Thanks. You too.', 'Appreciate it. Bye.'],
  neutral: ['Alright, see you around.', 'Okay. Bye then.'],
  declined: ["That's kind, but I'll pass. Nice meeting you though.", "Maybe another time. Take care."],
  poor: ['I… should really go.', 'Okay. Bye.'],
  walkedOff: ['I said I’m fine. Bye.', 'I’m going to go now.'],
}

export const INSIGHTS = {
  excellent: 'Common ground first, then the café came up naturally.',
  positivePassive: 'They were keen. A clear invitation could have brought them straight over.',
  positiveWarm: "A good chat, and you didn't push. They'll remember the friendly face.",
  positiveCurious: "They're curious. A little more rapport and they'd have come straight over.",
  respectful: "They weren't up for a chat. Giving them space was the right call.",
  plain: 'Pleasant enough, but you never quite found common ground.',
  declined: "They liked you, but the café wasn't for them. Reading that sooner helps.",
  pushy: 'Too much, too soon. They needed more rapport before the pitch.',
  pressure: "They'd already shown they weren't interested.",
  lingered: 'They were in a hurry, and the chat ran long.',
}
