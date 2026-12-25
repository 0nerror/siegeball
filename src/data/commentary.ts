/** Original match banter for Pip Sprocket (excitable goblin) and Brann Copperbeard (unimpressed dwarf). */
export type Speaker = 'pip' | 'brann';
export type Cue =
  | 'kickoff' | 'goal' | 'goal3' | 'owngoal' | 'rocketgoal' | 'buzzer' | 'save' | 'post' | 'wide' | 'block' | 'intercept'
  | 'bighit' | 'knockout' | 'whiff' | 'revive' | 'special' | 'stampedefail' | 'bounceoff' | 'hazard' | 'stall'
  | 'comeback' | 'blowout' | 'closing' | 'halftime' | 'overtime' | 'tired' | 'win' | 'intro';

/** One or two short beats. {a} is the acting athlete, {b} the victim or partner, {t} the team. */
export type Exchange = [Speaker, string][];

export const LINES: Record<Cue, Exchange[]> = {
  intro: [
    [['pip', 'Welcome to Siegeball! Nobody has explained the rules to me!'], ['brann', 'Ball. Gate. Try not to die.']],
    [['pip', 'What a crowd! What an atmosphere!'], ['brann', 'What a smell.']],
    [['brann', 'Good evening. I would rather be mining.'], ['pip', 'He means HELLO!']],
    [['pip', 'I can feel the magic in the air!'], ['brann', 'That is the drains.']],
  ],
  kickoff: [
    [['pip', 'The stone is loose!']], [['brann', 'And away they go. Regrettably.']], [['pip', 'It is on! It is so on!']],
    [['brann', 'Somebody pick it up, then.']], [['pip', 'Go! Go! Go somewhere!']],
  ],
  goal: [
    [['pip', '{a} puts it away!'], ['brann', 'The gate was very large. Still.']],
    [['pip', 'Straight through the gate!'], ['brann', 'That is what the hole is for.']],
    [['brann', 'Tidy finish from {a}.'], ['pip', 'He said something NICE!']],
    [['pip', 'Siege successful!'], ['brann', 'Send the keeper the repair bill.']],
    [['pip', '{a}! {a}! {a}!'], ['brann', 'We heard you the first time.']],
    [['brann', 'Two points. Try to contain yourselves.']],
    [['pip', 'Nothing but net!'], ['brann', 'And a bit of keeper.']],
  ],
  goal3: [
    [['pip', 'THREE POINTS! Someone check whether that was legal!'], ['brann', 'Legal? What sport do you think you are watching?']],
    [['pip', '{a} from another POSTCODE!'], ['brann', 'Showing off. Effectively.']],
    [['brann', 'Three. From there. I have seen catapults do worse.']],
    [['pip', 'That stone needed a packed lunch!'], ['brann', 'It got there before mine did.']],
  ],
  owngoal: [
    [['pip', 'Wrong gate! WRONG GATE!'], ['brann', 'In fairness, both of them are gates.']],
    [['brann', 'An own goal. Bold tactic.'], ['pip', 'They will never see it coming!']],
    [['pip', 'Does that count?'], ['brann', 'Sadly for {a}, yes.']],
  ],
  rocketgoal: [
    [['pip', 'IT HAD A ROCKET ON IT!'], ['brann', 'I am choosing not to look into that.']],
    [['brann', 'The gate is on fire.'], ['pip', 'That is how you know it counted!']],
  ],
  buzzer: [
    [['pip', 'AT THE HORN! AT THE ACTUAL HORN!'], ['brann', 'Some people leave everything to the last minute.']],
    [['brann', 'The clock said no. The stone disagreed.'], ['pip', 'I am CRYING!']],
  ],
  save: [
    [['pip', 'That was an incredible save!'], ['brann', 'Mostly by the face.']],
    [['brann', '{a} says no.'], ['pip', 'Rude! Brilliant, but rude!']],
    [['pip', 'Denied by {a}!'], ['brann', 'That is technically the job.']],
    [['pip', 'How did {a} reach that?'], ['brann', 'Spite.']],
    [['brann', 'Safe hands. Unsafe everything else.']],
  ],
  post: [
    [['pip', 'Off the frame!'], ['brann', 'The gate wins that one.']],
    [['brann', 'Clang. Lovely tone.'], ['pip', 'Was that an F sharp?']],
    [['pip', 'So close!'], ['brann', 'The post would like a word with its lawyer.']],
  ],
  wide: [
    [['pip', '{a} threw the stone into the concession stand!'], ['brann', 'That is one way to order lunch.']],
    [['brann', 'Wide. Comfortably, confidently wide.']],
    [['pip', 'Was {a} aiming at us?'], ['brann', 'If so, also a miss.']],
    [['brann', 'The gate is the bright thing. With the hole.']],
  ],
  block: [
    [['pip', 'Blocked!'], ['brann', 'With what, I dare not ask.']],
    [['brann', '{a} simply stood there. Inspired.']],
  ],
  intercept: [
    [['pip', 'Picked off by {a}!'], ['brann', 'That pass was gift-wrapped.']],
    [['brann', 'Wrong team, but a lovely throw.']],
    [['pip', 'Yoink!'], ['brann', 'Is that the technical term?'], ],
    [['pip', '{a} read that like a menu!']],
    [['brann', 'Somebody should have written the address more clearly.']],
  ],
  bighit: [
    [['pip', 'That tackle had a postal address!'], ['brann', 'Return to sender.']],
    [['brann', 'Lovely form. Terrible personal hygiene.']],
    [['pip', '{b} just met {a}!'], ['brann', 'At some speed.']],
    [['brann', 'I felt that in my beard.']],
    [['pip', 'Is that allowed?'], ['brann', 'Everything is allowed.']],
    [['pip', '{b} is fine!'], ['brann', '{b} is in several places.']],
  ],
  knockout: [
    [['pip', '{b} is having a little lie down!'], ['brann', 'Do not disturb.']],
    [['brann', 'Good night, {b}.'], ['pip', 'Should we send flowers?']],
    [['pip', 'How many fingers, {b}?'], ['brann', 'They said "Tuesday".']],
    [['brann', '{b} has left the conversation.']],
    [['pip', 'Counting stars! Literally!'], ['brann', 'Those are included with the ticket.']],
  ],
  whiff: [
    [['brann', '{a} has tackled the air. Air is winning.']],
    [['pip', 'Where was {a} going?'], ['brann', 'Emotionally? Nowhere good.']],
    [['pip', 'Whoosh!'], ['brann', 'A fine tackle on nobody.']],
  ],
  revive: [
    [['pip', '{a} is back from the dead!'], ['brann', 'Contractually obligated.']],
    [['brann', '{a} is up. Confused, but up.']],
    [['pip', '{a} has remembered which way is up!']],
  ],
  special: [
    [['pip', 'Oh, here comes something STUPID!'], ['brann', 'Stand back. Further.']],
    [['brann', 'That will be the signature move, then.'], ['pip', 'COVER YOUR SNACKS!']],
    [['pip', 'They are doing the thing! THE THING!']],
  ],
  stampedefail: [
    [['pip', '{a} is still running!'], ['brann', 'Somebody tell them which way the match is going.']],
    [['brann', 'All that beef and nobody home.']],
  ],
  bounceoff: [
    [['brann', 'You cannot tackle a castle.'], ['pip', '{a} just TRIED!']],
    [['pip', 'Tonk!'], ['brann', 'Dwarven engineering. You are welcome.']],
  ],
  hazard: [
    [['pip', 'The arena got one!'], ['brann', 'The arena is unbeaten this season.']],
    [['brann', 'There was a sign, {a}. There was a very large sign.']],
    [['pip', 'Is the building allowed to tackle?'], ['brann', 'Read your ticket.']],
  ],
  stall: [
    [['brann', 'The stone got bored and left.']], [['pip', 'It MOVED! It has FEELINGS!'], ['brann', 'It has a timer.']],
  ],
  comeback: [
    [['pip', '{t} are level!'], ['brann', 'Now I have to pay attention.']],
    [['pip', 'What a comeback from {t}!'], ['brann', 'Half my wager was on despair.']],
  ],
  blowout: [
    [['brann', 'This is no longer a contest. It is a warning.']],
    [['pip', 'Is there a mercy rule?'], ['brann', 'There is not even a mercy.']],
  ],
  closing: [
    [['pip', 'Nearly out of time!'], ['brann', 'Aren\'t we all.']],
    [['brann', 'Seconds left. Panic accordingly.']],
  ],
  halftime: [
    [['pip', 'Halftime! Pies!'], ['brann', 'Finally, some quality.']],
    [['brann', 'Halftime. Count your teeth.'], ['pip', 'Eleven!']],
  ],
  overtime: [
    [['pip', 'OVERTIME! Next goal wins!'], ['brann', 'I had dinner plans.']],
    [['brann', 'Level. Of course it is. Sudden death, then.'], ['pip', 'Not ACTUAL death!']],
  ],
  tired: [[['brann', 'The keepers have stopped trying.'], ['pip', 'Their contracts expired a minute ago!']]],
  win: [
    [['pip', '{t} WIN!'], ['brann', 'Somebody had to.']],
    [['brann', 'Victory for {t}. Glory. Gold. Broken bones.'], ['pip', 'Mostly bones!']],
  ],
};
