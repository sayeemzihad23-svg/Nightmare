export const TITLE = "NIGHTMARE – THE FORGOTTEN FLOOR";

export const LEVELS = [
  {
    name: "Abandoned Reception",
    short: "B1 • RECEPTION",
    wall: 0x66716c,
    floor: 0x474e4d,
    light: 0x9fc5ac,
    fog: 0x101817,

    key: "Reception master key",
    puzzle: "Security shutter",
    code: "2719",

    clue:
      "The shutter code is four digits. The first two are the " +
      "number of years since closure. The final two are the " +
      "last two digits of Ward 19.",

    document:
      "CLOSURE ORDER\n\n" +
      "Blackwood Medical Center was sealed 27 years ago.\n\n" +
      "Staff must surrender identification before evacuation. " +
      "Patients from Ward 19 are not to be moved upstairs.\n\n" +
      "Nobody should answer the telephone after midnight.",

    recording:
      "Security log. The last bus is gone. Four nurses are " +
      "missing. Something keeps walking between the reception " +
      "desk and the sealed elevators.",

    hidden:
      "Photograph 01: The hospital director is standing beside " +
      "a patient whose face has been scratched away. On the " +
      "back: SUBJECT ZERO WAS A CHILD.",

    objective: "Find the reception key and security instructions.",

    exit: "Open the service corridor",

    enemy: "stalker"
  },

  {
    name: "Dark Hospital Corridor",
    short: "B2 • SERVICE CORRIDOR",
    wall: 0x53626a,
    floor: 0x343f45,
    light: 0x8ab3ca,
    fog: 0x0b1218,

    key: "Maintenance key",
    puzzle: "Emergency power relay",
    code: "4312",

    clue:
      "Restore the four relays in this order: NORTH, WEST, " +
      "SOUTH, EAST. Relay labels: NORTH 4, EAST 2, SOUTH 1, WEST 3.",

    document:
      "MAINTENANCE REPORT\n\n" +
      "The emergency relay trips whenever the lower wards " +
      "consume power. Do not reconnect the laboratory until " +
      "the access doors have been sealed.\n\n" +
      "The nurse still makes her rounds. She follows sound.",

    recording:
      "I turned off the generator, but I can still hear the " +
      "ventilation fans. She is out there. Don't run unless " +
      "you have somewhere to hide.",

    hidden:
      "Photograph 02: Four operating rooms. Twelve beds. " +
      "No patients on the official register.",

    objective: "Restore power to the ward entrance.",

    exit: "Enter the patient ward",

    enemy: "nurse"
  },

  {
    name: "Patient Ward",
    short: "B3 • WARD 19",
    wall: 0x6e6159,
    floor: 0x504945,
    light: 0xd6ae86,
    fog: 0x17110e,

    key: "Ward supervisor key",
    puzzle: "Medicine cabinet interlock",
    code: "5831",

    clue:
      "The four patients were evacuated in alphabetical order. " +
      "Their beds were: Anne 5, David 1, Ben 8, Claire 3.",

    document:
      "NURSING JOURNAL\n\n" +
      "Anne stopped speaking on Tuesday. Ben has been awake " +
      "for six days. Claire says the walls are breathing. " +
      "David insists he remembers every previous experiment.\n\n" +
      "Their names were removed from the hospital database.",

    recording:
      "We were ordered to administer the same injection to " +
      "every patient in the ward. The doctors called it a sleep " +
      "study. Nobody slept.",

    hidden:
      "Patient bracelet: BLACKWOOD MEMORY STUDY. Participant " +
      "number 07. Your own name is printed on the inside.",

    objective: "Examine the ward records and unlock the medicine cabinet.",

    exit: "Descend to the laboratory",

    enemy: "both"
  },

  {
    name: "Underground Laboratory",
    short: "B4 • LABORATORY",
    wall: 0x415a5c,
    floor: 0x35474a,
    light: 0x79e4d8,
    fog: 0x071716,

    key: "Research director keycard",
    puzzle: "Specimen containment lock",
    code: "6204",

    clue:
      "Specimen ID: 62. Containment chamber: 04. " +
      "The access code combines the specimen ID followed " +
      "by the two-digit chamber number.",

    document:
      "PROJECT NIGHTMARE\n\n" +
      "Subject 62 no longer responds to ordinary sedation.\n\n" +
      "The entity reconstructs itself from the memories of " +
      "nearby subjects. Familiar locations make it stronger.\n\n" +
      "Containment requires three independent electrical relays.",

    recording:
      "Director's final statement. We never created a cure. " +
      "We created an audience for suffering. If you find " +
      "the archive, carry it to the surface.",

    hidden:
      "Research archive: a complete list of unauthorized " +
      "experiments, payment records and the director's signature.",

    objective: "Recover the containment access keycard.",

    exit: "Enter the secret basement",

    enemy: "both"
  },

  {
    name: "Secret Basement",
    short: "B5 • CONTAINMENT",
    wall: 0x574a49,
    floor: 0x3e3939,
    light: 0xd57c69,
    fog: 0x160d10,

    key: "Emergency containment key",
    puzzle: "Basement isolation gate",
    code: "9371",

    clue:
      "Emergency isolation sequence: RED 9, WHITE 3, " +
      "BLUE 7, GREEN 1. Enter in that order.",

    document:
      "FINAL CONTAINMENT PROCEDURE\n\n" +
      "Activate all three electrical relays. Stay clear of " +
      "Subject 62 during its charge. Its heavy body takes " +
      "several seconds to recover after impact.\n\n" +
      "An emergency exit is located in the northeast chamber.",

    recording:
      "If you activate the permanent containment sequence, " +
      "the doors will seal from the inside. The evidence can " +
      "still be transmitted, but nobody can leave.",

    hidden:
      "The original consent form. You were never a visitor. " +
      "You were the patient who escaped 27 years ago.",

    objective: "Unlock containment and activate three electrical relays.",

    exit: "Reach the emergency escape hatch",

    enemy: "boss"
  }
];

export const ENDINGS = {
  escape: {
    title: "ENDING I — THE SURVIVOR",

    body:
      "You force the emergency hatch open. Cold morning air " +
      "fills your lungs for the first time in what feels like years.\n\n" +
      "Blackwood Medical Center disappears behind the trees.\n\n" +
      "That night, you wake to the sound of hospital footsteps " +
      "outside your bedroom."
  },

  revelation: {
    title: "ENDING II — THE TRUTH",

    body:
      "The archive reaches every major news station before dawn.\n\n" +
      "The names of the missing patients are published. " +
      "An investigation begins, and the directors responsible " +
      "for Blackwood can no longer hide.\n\n" +
      "For the first time in 27 years, the hospital is silent."
  },

  containment: {
    title: "ENDING III — THE LAST PATIENT",

    body:
      "You engage permanent containment.\n\n" +
      "Steel doors close above you. The emergency transmission " +
      "leaves the building while the laboratory sinks into darkness.\n\n" +
      "The Experiment cannot reach the surface.\n\n" +
      "Somewhere beyond the sealed door, a telephone begins to ring."
  }
};

export function newProgress() {
  return {
    version: 1,

    level: 0,

    health: 100,
    battery: 100,
    batteries: 2,
    medical: 1,

    documents: [],
    clues: [],
    recordings: [],
    evidence: [],

    collected: [],
    keys: [],
    gates: [],
    secrets: [],

    relays: [],

    deaths: 0,

    seconds: 0,

    ending: null
  };
}

export const DEFAULT_SETTINGS = {
  quality: "medium",
  volume: 0.65,
  muted: false,

  sensitivity: 1,

  vibration: true,
  invertY: false,

  buttonSize: 60,
  opacity: 0.86,

  toggleSprint: false,

  reducedEffects: false
};
