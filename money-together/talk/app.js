"use strict";
(() => {
  // src/site/blueprintNote.ts
  var RULE = "A plan with ticked deposits is locked. One with nothing ticked yet would be replaced by what you type.", BLUEPRINT_NOTE = `Already have a plan in the Savings Blueprint? It holds one at a time. ${RULE}`, BLUEPRINT_NOTE_HERE = `Already have a plan here? This page holds one at a time. ${RULE}`;

  // src/moneytalk/content.ts
  var HEAD = {
    h1: ["Better money conversations.", "Clearer plans."],
    lede: "Pick a topic. Start with three questions. Do it together, or on your own.",
    promise: "No scores. No right answers. Skip anything."
  }, HOW = [
    ["Pick a topic", "Start anywhere. Each one works on its own."],
    ["Take a moment on your own", "Tap your picks for the everyday questions. The personal ones are just prompts to think about."],
    ["Talk, or pass", "Different answers aren\u2019t a problem. They\u2019re what there is to talk about."],
    ["Keep something useful", "Every topic ends with a page you can print, and one small thing to try if you\u2019d like."]
  ], STAT = {
    text: "If money talks feel awkward, you\u2019re in good company. In one survey of U.S. adults together three years or more, nearly half said they avoid money conversations to prevent arguments.",
    src: "Fidelity Investments, Couples & Money Study: 49% of 3,193 married or partnered U.S. adults, surveyed October 14 to November 2, 2025; released May 2026."
  }, TIPS = [
    "Pick a calm moment. Not mid-argument, and not right after a big purchase.",
    "Answer for yourself, not for what you think someone wants to hear.",
    "Try \u201Ctell me more\u201D before \u201Cwhy would you\u2026\u201D",
    "Stop whenever you like. Nothing has to be settled today."
  ], FORMATS = {
    one: ["One phone", "Take turns answering, with a hidden hand-over in between."],
    two: ["Two phones", "Each of you opens this page and answers alone. Then talk. The phones never connect to each other."],
    solo: ["On my own", "Think it through for yourself. No partner needed."],
    together: ["Together", "On one phone or two. There\u2019s nothing to answer on screen, so there\u2019s no hand-over."],
    paper: ["On paper", "Print a blank worksheet. One copy each, so your answers stay yours until you share them."]
  }, PRIVACY = [
    ["This page doesn\u2019t save or send your answers.", "They\u2019re held only in this open page. Closing it, reloading it or going back normally clears them. To be sure, tap \u201CLeave now\u201D or \u201CClear answers\u201D first. Switching to another tab or app usually doesn\u2019t clear them. Browsers differ, and we can\u2019t control what yours keeps or brings back."],
    ["The personal questions don\u2019t record anything.", "Topics like debt, income, family and feelings are prompts to think about. There\u2019s nothing to tap, so there\u2019s no answer to find, print or copy. A blank worksheet does print the questions."],
    ["Skip anything.", "You never owe anyone an answer. A skipped question looks the same whoever skipped it, and we never say who. But if you answered and no picks appear, you may be able to work it out. So may your partner. We can\u2019t prevent that."],
    ["Leave now is on every screen.", "It clears your answers, blanks the page and opens a weather website. On a keyboard, press Escape twice. The Back button may then show whatever you had open before this page."],
    ["What Leave now can\u2019t do.", "It doesn\u2019t erase your browser history, close other tabs, clear your clipboard or stop something already printing. It can\u2019t protect you from someone who is watching or monitoring this device. If that\u2019s a worry, use a device they can\u2019t get to."],
    ["What your device may keep.", "Your history can show this page\u2019s address. Your phone may keep a small picture of the screen when you switch apps, and your keyboard may remember words you type. Anything you copy stays on your clipboard until something replaces it. Anything you print or save is yours to keep safe."],
    ["Who can see that you visited.", "We don\u2019t use analytics, counters or trackers here. As with any website, the company that hosts our pages can see that a page was loaded, but not your answers."],
    ["Please don\u2019t type account numbers or passwords.", "This tool never needs them."]
  ], SAFETY = {
    h: "Money talks should feel safe",
    body: [
      "If a partner controls all the money, questions every purchase, takes your pay, or stops you from working or getting to a bank account, those can be signs of financial abuse. It isn\u2019t your fault, and you don\u2019t have to do any of this with them.",
      "If you\u2019re in the U.S., the National Domestic Violence Hotline is free, confidential and open 24/7."
    ],
    routes: [
      ["Call", "1-800-799-7233", "tel:+18007997233"],
      ["Text", "START to 88788", "sms:88788"],
      ["Chat", "thehotline.org", "https://www.thehotline.org/"],
      ["The Deaf Hotline: video phone", "1-855-812-1001", "tel:+18558121001"]
    ],
    after: [
      "Prefer another language? Advocates can help in many languages. The website is also in Spanish.",
      "Outside the U.S.: contact your local emergency number or a local domestic violence service. Searching \u201Cdomestic violence helpline\u201D with the name of your country can help you find one.",
      "In immediate danger? Call 911, or your local emergency number.",
      "If someone checks your phone or computer, use one they can\u2019t get to, if you can. Calls, texts, searches and website visits can show up on your phone, your bill or your browser history. Message and data rates may apply. If you open a support website from here, it opens in its own tab, so close that tab too."
    ],
    short: "If money is being used to control you, free, confidential help is open 24/7 in the U.S.: 1-800-799-7233, text START to 88788, or thehotline.org. Elsewhere, contact a local domestic violence service."
  }, SEEN = "If you both answer, you\u2019ll both see it. If either of you skips, no picks are shown for this one.", THINK = "There\u2019s nothing to tap, and nothing here is recorded. You\u2019ll both see this same prompt later. Say what you like about it, or nothing.", ONLY_WRITE = "Write only what you\u2019d be fine having someone else read.", TALK_LABEL = "Talk about it, or pass";
  var CONSENT = "Only do this if you both want to. Either of you can skip, stop or do it alone, with no reason needed.", INFER = "We never say who skipped. But if you answer and no picks appear, you may be able to guess, and so may your partner.", KEEP_CARE = "Printing leaves a paper copy, and a printer may keep a record. Copying leaves it on this device\u2019s clipboard.", DRAFT = "Draft. Nothing here is a promise.", HANDOVER_MORE = "They\u2019re all new. Because you each answer privately again, you\u2019ll pass the phone one more time.", DEBT_NOTE = "Choosing to help with a partner\u2019s debt isn\u2019t the same as being legally responsible for it. Responsibility can depend on whose names are on the loan or account, the type of debt, whether you\u2019re married and your state\u2019s rules. Before you add your name or combine debts, it\u2019s worth getting advice for where you live.", CREDIT_NOTE = "A credit report and a credit score are two different things. The report lists your accounts and payment history. You can check yours from all three bureaus free every week at AnnualCreditReport.com. Those free reports don\u2019t normally include a score. Some banks and card companies show customers a score for free.", NOT_SURE = "Not sure yet", TOPICS = [
    {
      id: "M1",
      name: "Before Moving In Together",
      icon: "key",
      card: "Rent, bills, and the great couch question.",
      lesson: "Talk about who pays for what before the boxes arrive.",
      quickMin: 5,
      fullMin: 20,
      intro: "Moving in together turns \u201Cmy electric bill\u201D into \u201Cthe electric bill.\u201D A little planning now can save some guessing later. Start with the home, and leave the rest for another day.",
      soloIntro: "Thinking about sharing a home? Work out what matters to you first. You don\u2019t have to show this to anyone.",
      qs: [
        { id: "M1-01", t: "What\u2019s shared", q: "How much of your day-to-day money would you like to share at home?", why: "There\u2019s no better end of this scale. Knowing where you each sit helps you plan.", type: "scale", opts: ["Keep it all separate", "Mostly separate", "About half and half", "Mostly shared", "Share it all"], talk: "What would an ordinary month at home look like? What\u2019s shared, and what stays yours?", solo: "Which costs would you be glad to share? Which would you rather keep yours?" },
        { id: "M1-02", quick: 1, t: "Splitting the rent", q: "How would you like to split the rent?", why: "It\u2019s often the biggest shared bill, and several splits can feel fair.", type: "one", opts: ["Half each", "By income: the same share of each person\u2019s pay", "So we each have about the same left over", "One pays rent, the other covers other costs", "Something else"], talk: "What makes a split feel fair to you? What would each of you have left?", solo: "What could you pay each month and still feel comfortable? What would feel unfair to you?", tool: "split" },
        { id: "M1-03", t: "The lease and the deposit", q: "Whose names would you like on the lease?", why: "What a lease says about names, deposits and leaving early matters, and rules differ from place to place.", type: "one", opts: ["Both of ours", "Just one of ours", "One of us already has the lease", NOT_SURE], ns: 0, talk: "What would each of you need to feel secure at home? Who pays the deposit, and who gets it back?", solo: "What would you need in writing to feel secure in a shared home?" },
        { id: "M1-04", quick: 1, t: "Who handles the bills", q: "How would you like bills like power and internet to get paid?", why: "A bill that \u201Csomeone\u201D pays can easily become a bill nobody paid.", type: "one", opts: ["One of us takes care of them", "We each take certain bills", "Automatically, from a shared account", "Something else"], talk: "What would make bill-paying easy for both of you? How would you both know it\u2019s done?", solo: "Which bills would you be happy to own? Which would you rather not chase?" },
        { id: "M1-05", t: "Groceries and home stuff", q: "How would you like to pay for groceries and everyday home stuff?", why: "Small costs come up most often. Deciding once saves deciding every Tuesday.", type: "one", opts: ["A shared pot or card", "Take turns", "Buy our own, split the shared things", "Keep a tab and settle up", "Something else"], talk: "What counts as shared? Toilet paper? Fancy coffee? Is there a setup you\u2019d both like to try for a month?", solo: "What do you spend on food and home things now? What would you want to keep buying just for you?" },
        { id: "M1-06", t: "Whose couch is it?", q: "If you buy furniture or other big things together, how would you like ownership to work?", why: "It\u2019s an easier chat before the couch arrives. What counts legally can depend on what you put in writing and where you live.", type: "one", opts: ["Shared by both of us", "In line with what each of us paid", "We write down who paid for what", "We decide item by item"], talk: "Pick one real thing you might buy. Who pays, and whose is it?", solo: "What are you bringing that you\u2019d want to stay yours?" },
        { id: "M1-08", quick: 1, t: "If income drops", q: "If one of you earned less for a while, how might you handle rent?", why: "This is easier to picture on a calm day.", type: "one", opts: ["The other covers more for a while", "Use savings first", "Change the split", "Cut costs together", "Something else"], talk: "How long would \u201Ca while\u201D feel okay? What support would each of you want?", solo: "If your pay dropped, how long could you cover your share? What would help you feel ready?" }
      ],
      extra: [
        { id: "M1-09", s: 1, t: "If the plan changes", q: "What does the lease say about ending it early, or one person leaving?", why: "Every shared home has a lease or a deposit to think about. This is about the paperwork, not about the two of you.", talk: "You could look at the notice period, the deposit, and whose name is on what. You can also read it on your own." },
        { id: "M1-12", t: "Renters insurance", q: "Should you look into renters insurance?", why: "If something happened to your things, would you want help replacing them?", talk: "If you\u2019re curious: who could look up a quote?" },
        { id: "M1-13", t: "The extras", q: "If one person\u2019s choice raises a shared cost, who pays the difference?", why: "Think of a pet, a big gaming setup, or a guest who stays a month.", talk: "Pick one real example. How would you each like to handle it?" },
        { id: "M1-14", t: "Home habits", q: "Which home habits might you see differently?", why: "Thermostat wars are money wars in a sweater.", talk: "Heating, takeout, streaming, decorating, hosting. Which one would be fun to compare?" },
        { id: "M1-15", s: 1, t: "What\u2019s on your mind", q: "Is there anything about the money side of moving in that you\u2019d like to mention?", why: "Only if you\u2019d like to. Small worries count.", talk: "\u201COne thing I\u2019m wondering about is\u2026\u201D" }
      ],
      open: ["What are you most looking forward to about sharing a home?", "Is there a cost you\u2019d like to understand better before you decide?", "What would you like to leave for another day?"],
      take: { name: "Our Move-In Plan", soloName: "My Move-In Plan", why: "One page for the first few months. Change it whenever you like.", lines: [
        { l: "We\u2019ll split the rent", q: "M1-02", quick: 1 },
        { l: "Bills get paid", q: "M1-04", quick: 1 },
        { l: "If income drops, we\u2019ll first", q: "M1-08", quick: 1 },
        { l: "Groceries and home stuff", q: "M1-05" },
        { l: "Big things we buy", q: "M1-06" },
        { l: "Names on the lease", q: "M1-03" },
        { l: "We\u2019ll see how it\u2019s going on", kind: "date", quick: 1 }
      ] },
      soloSteps: ["Read the lease before you sign it. Look for what happens if someone leaves early.", "List the bills you\u2019d expect to split, and what your part could be.", "Put a date on your calendar to look at this again."],
      steps: ["Read the lease before anyone signs it. Look for what happens if someone leaves early.", "List the shared bills, and who looks after each one.", "Pick a grocery setup to try for a month.", "Keep a simple note of who paid for big things.", "Put a first home-money check-in on the calendar."]
    },
    {
      id: "M2",
      name: "Before Saying \u201CI Do\u201D",
      icon: "rings",
      card: "The guest list can wait. This is the other list.",
      lesson: "Learn how each of you thinks about money and what you hope for.",
      quickMin: 5,
      fullMin: 25,
      intro: "Goals, family, careers and who files the paperwork. For engaged couples, and for anyone thinking about a long future together, married or not.",
      soloIntro: "Before the big conversations, get to know your own answers. This works whether or not there\u2019s a date on the calendar.",
      qs: [
        { id: "M2-02", quick: 1, t: "What money means to you", q: "What does money mean most to you? Pick up to two.", why: "Two people can want the same budget for very different reasons.", type: "many", max: 2, opts: ["Security", "Freedom", "Fun and experiences", "Taking care of family", "Giving to others", "Building for the future", "Something else"], talk: "Tell each other about a time money gave you that feeling. How could your plans leave room for both of you?", solo: "When did you last feel really good about a money choice? What made it good?" },
        { id: "M2-09", quick: 1, t: "Hopes for the next five years", q: "Which money goals matter most to you? Pick up to three.", why: "It\u2019s easier to plan for something once you\u2019ve said it out loud.", type: "many", max: 3, opts: ["Emergency savings", "A home", "Travel", "Learning something new", "Later in life", "A big purchase", "Something else"], talk: "Why does your top one matter to you? Some goals can be shared, and some can stay yours.", solo: "If you could only fund one this year, which would it be? What\u2019s one small step, even one that costs nothing?", tool: "blueprint" },
        { id: "M2-10", quick: 1, t: "Making big decisions", q: "How would you like to make big money decisions that affect you both?", why: "Big decisions are easier when you already know how you\u2019ll make them. However you decide, nobody\u2019s own money gets promised without their yes.", type: "one", opts: ["Only if we\u2019re both happy with it", "Talk, sleep on it, then decide", "More say for whoever it affects most", "Take turns leading", "Something else"], talk: "Think of a big choice you\u2019ve already made. What went well? What would you do differently?", solo: "How do you like to decide: fast, slow, with a list, with a friend? What helps you feel heard?" },
        { id: "M2-03", s: 1, t: "Accounts after the wedding", q: "Would you like anything about your bank accounts to change?", sq: "If you married, would you want anything about your bank accounts to change?", why: "Joint, separate and a mix can all work. So can changing nothing.", type: "think", nt: "What do other couples do?", note: "In a December 2025 survey of partnered U.S. adults, 38% combined everything, 36% used a mix and 26% kept everything separate. There\u2019s no single \u201Cnormal.\u201D*", src: "*Bankrate/YouGov, 1,208 U.S. adults married, in a civil partnership or living with a partner, surveyed December 2\u20138, 2025.", talk: "Joint, separate, a mix, or no change: what would you like to know more about? Our Money Rules compares the setups.", solo: "What would you want to keep in your own name, whatever happens?" },
        { id: "M2-05", t: "The wedding budget", q: "What sounds like a comfortable way to plan the wedding budget?", sq: "If you had a wedding, what would feel comfortable to spend?", why: "However big or small the day is, the bill comes home with you.", type: "one", opts: ["Small and simple", "Somewhere in the middle", "A big celebration", "We\u2019d work out the size from what we can spend", "No wedding, or it\u2019s already happened", NOT_SURE], ns: 0, talk: "Which part of the day matters most to each of you? Could the budget protect both?", solo: "Which part of the day matters most to you? Which part would you happily skip?" },
        { id: "M2-06", s: 1, t: "Family and money", q: "Is money from family, or for family, part of your picture?", why: "Families handle this in many ways. All of them are fine to talk about, or not.", type: "think", talk: "Share as much or as little as you like. If you\u2019d both like to: how would you want to decide about family and money?", solo: "What do you give or receive now? Is there anything you\u2019d like to change?" },
        { id: "M2-07", s: 1, t: "Work changes", q: "Can you picture any work changes in the next few years?", why: "Paychecks change. It helps to know what\u2019s on each other\u2019s mind.", type: "think", talk: "If something changed, how could the bills get paid? How would each of you still have your own money?", solo: "What change would you make if money weren\u2019t in the way? What would you need saved first?" },
        { id: "M2-08", t: "Home", q: "Where would you like to be living in five years?", why: "Renting, buying and moving each need a different savings plan.", type: "one", opts: ["Renting, and happy with it", "In a home we\u2019re buying", "Right where I am now", "Somewhere new", NOT_SURE], ns: 0, talk: "What does \u201Chome\u201D need to have for each of you?", solo: "What are your three must-haves for a home? Which one would you trade?" },
        { id: "M2-11", t: "The paperwork", q: "If you marry, how would you like to handle the money paperwork?", why: "Names, beneficiaries, insurance and taxes. Boring right up until they matter.", type: "one", opts: ["One of us takes the lead", "Split the list", "Do it together, with snacks", NOT_SURE], ns: 0, talk: "Look at the list at the end of this topic. Who\u2019d like to take which item?", solo: "Do you know who your current beneficiaries are? That\u2019s a good five-minute check." }
      ],
      extra: [
        { id: "M2-01", s: 1, t: "How you grew up with money", q: "Is there a money habit from home you\u2019d like to keep, or let go?", why: "Only if you\u2019d like to share. Everyone\u2019s story is different.", talk: "Name one habit. Keep it, or let it go?" },
        { id: "M2-12", s: 1, t: "Children", q: "Do you want to talk about children and money?", why: "Every family looks different. If this isn\u2019t one for you, or not today, just pass it by.", talk: "If you\u2019d both like to: what\u2019s one thing you\u2019d want the other to know?" },
        { id: "M2-13", s: 1, t: "A prenup", q: "How do you feel about a prenuptial agreement?", why: "Some couples want one, some don\u2019t. Being curious isn\u2019t a judgment.", talk: "What would it mean to each of you? The rules depend on where you live, so a family lawyer is the person to ask." },
        { id: "M2-14", t: "Later in life", q: "What does an ordinary Tuesday look like when you\u2019re older?", why: "It\u2019s easier to save for a picture than for a number.", talk: "Each of you: describe your Tuesday. Is there a dog?" }
      ],
      open: ["What\u2019s one thing about money you admire in each other?", "Which of these would be nicest to talk about first?", "What would you like to leave for another day?"],
      take: { name: "Our Next-Year Page", soloName: "My Next-Year Page", why: "A short picture of what you\u2019re each hoping for, and what happens next.", lines: [
        { l: "A goal we\u2019d like to work on", q: "M2-09", quick: 1 },
        { l: "We\u2019ll make big decisions like this", q: "M2-10", quick: 1 },
        { l: "Our accounts", opts: ["Keep things as they are", "Look at the options together", "Change something, bit by bit"] },
        { l: "The wedding budget", q: "M2-05" },
        { l: "Paperwork", q: "M2-11" },
        { l: "A goal of your own to add, if you\u2019d like (optional)", kind: "text", quick: 1, soloL: "One goal that\u2019s just mine" },
        { l: "We\u2019ll look at this again on", kind: "date", quick: 1 }
      ] },
      soloSteps: ["Choose a first goal, and a small amount to start with.", "Check who is named as beneficiary on any retirement accounts and insurance you have.", "If you marry: for U.S. federal taxes, being married on the last day of the year generally sets your filing options for that year. Married couples generally file jointly or separately, with some exceptions, and the IRS suggests working out the tax both ways. If you have a job, it also asks newlyweds to check their withholding and give their employer a new Form W-4 within 10 days.*", "If your name changes: the name on a tax return needs to match Social Security\u2019s records.*", "If you want to: ask a lawyer about a will or a prenup."],
      steps: ["Choose a first goal, and a small amount to start with.", "Decide what, if anything, changes about your accounts.", "If you marry: review beneficiaries on retirement accounts and insurance.", "If you marry: for U.S. federal taxes, being married on the last day of the year generally sets your filing options for that year. Married couples generally file jointly or separately, with some exceptions, and the IRS suggests working out the tax both ways. If you have a job, it also asks newlyweds to check their withholding and give their employer a new Form W-4 within 10 days.*", "If a name changes: the name on a tax return needs to match Social Security\u2019s records.*", "If either of you wants to: ask a lawyer about wills or a prenup."],
      stepsSrc: "*IRS Tax Tip 2026-54 (July 7, 2026). U.S. federal rules; states can differ. This is general information, not tax or legal advice."
    },
    {
      id: "M3",
      name: "Monthly Money Date",
      icon: "mug",
      card: "A short check-in you repeat every month. Snacks encouraged.",
      lesson: "A short, regular money chat can keep small things small.",
      quickMin: 5,
      fullMin: 25,
      together: 1,
      intro: "Same short agenda every month. A look back, a look ahead, and a next date. Miss a month? Just pick the next one. Nobody\u2019s keeping score.",
      soloIntro: "A money date for one. Same agenda, better odds of getting the good snack.",
      qs: [
        { id: "M3-01", quick: 1, s: 1, t: "Money mood", q: "How do you feel about money this month?", why: "It\u2019s hard to plan when something\u2019s weighing on you.", type: "think", talk: "Share it if you\u2019d like to. If someone does, just listen. No fixing needed.", solo: "What\u2019s one thing behind that feeling? What would move it up one step?" },
        { id: "M3-02", t: "One win", q: "What\u2019s one money win from this month, big or small?", why: "So this never turns into a performance review.", type: "think", talk: "Swap wins. Paid a bill early? Found $5 in a coat? It all counts.", solo: "Say it, write it, or text it to a friend. It counts." },
        { id: "M3-03", s: 1, t: "Any surprises?", q: "Did anything about money surprise you this month?", why: "Surprises show where a plan needs a tweak, not who messed up.", type: "think", talk: "What would make the next surprise easier to handle?", solo: "Was it a one-off, or something to plan for next time?" },
        { id: "M3-04", s: 1, t: "Bills check", q: "What\u2019s due before your next money date?", sq: "How are your bills looking?", why: "A two-minute look can catch a late bill or a forgotten subscription.", type: "think", talk: "Look at the shared bills together. Is there anything to pay, cancel or ask about?", solo: "What\u2019s due before your next check-in?" },
        { id: "M3-05", s: 1, t: "Goal check", q: "Would you like to look at a savings goal?", why: "Seeing progress helps a goal feel real. Pausing one is fine too.", type: "think", talk: "Keep it, change it, or pause it? Any of those is a plan.", solo: "Keep it, change it, or pause it? Any of those is a plan.", tool: "blueprint" },
        { id: "M3-06", quick: 1, t: "Coming up", q: "What costs are coming up next month?", why: "Birthdays come every year, and somehow they\u2019re still a surprise.", type: "think", talk: "Birthdays, travel, the car, a yearly bill? Put them on one list. Does anything need money set aside now?", solo: "Put them in your calendar. Does anything need money set aside now?" },
        { id: "M3-07", quick: 1, t: "One decision", q: "Is there one money decision that would be good to make this month?", why: "One a month is doable. \u201CNone this month\u201D is an answer too.", type: "think", talk: "Name one each, or say \u201Cnone.\u201D Which one is this month\u2019s? The rest can wait.", solo: "What\u2019s one decision you\u2019ve been putting off? What\u2019s the smallest next step?" },
        { id: "M3-08", s: 1, t: "Open door", q: "Is there anything else about money you\u2019d like to bring up?", why: "The door\u2019s open. Walk through it, or don\u2019t.", type: "think", talk: "\u201CYes, but another time\u201D works. So does \u201Cnope.\u201D", solo: "Is there anything you\u2019d like to talk over with someone you trust?" },
        { id: "M3-09", t: "Something fun", q: "Would you like to plan something fun that fits the budget?", why: "Optional, like everything here. Free counts.", type: "think", talk: "A free outing, a small treat, something at home? Or not this month.", solo: "What\u2019s a treat you\u2019d enjoy that costs little or nothing?" },
        { id: "M3-10", t: "How was this?", q: "What would make the next money date better?", why: "If it feels like a chore, change it.", type: "think", talk: "Shorter? Longer? A different time or place? Better snacks?", solo: "What would make you want to do this again next month?" }
      ],
      extra: [
        { id: "M3-T01", t: "Choose a goal", q: "What\u2019s one thing you\u2019d like to save for?", why: "A goal gives the month a direction.", talk: "Name it, a rough amount, and a rough date." },
        { id: "M3-T02", t: "Subscriptions", q: "Which subscriptions do you still use?", why: "Small charges hide well.", talk: "List them. Keep, share or cancel?" },
        { id: "M3-T03", s: 1, t: "A cushion", q: "What would \u201Cenough to feel calmer\u201D be in savings?", why: "A cushion can make a surprise bill easier to handle. It\u2019s fine if there isn\u2019t one yet.", talk: "It can be a small number. It can be a shared cushion, or one each." },
        { id: "M3-T04", s: 1, t: "Credit reports", q: "When did you last look at your own credit reports?", why: "Mistakes happen, and looking is free.", talk: "Each person can check their own, free every week, at AnnualCreditReport.com. Those reports don\u2019t normally include a credit score. Sharing what\u2019s in them is up to you." },
        { id: "M3-T06", t: "Revisit your rules", q: "Do your money rules still fit?", why: "Life changes. Rules can too.", talk: "Pick one from Our Money Rules to keep, change or drop. Does your personal money still feel right?" },
        { id: "M3-T07", t: "Bill check-up", q: "Could any bill cost less?", why: "Prices creep up quietly.", talk: "Pick one, like phone or insurance, and compare a couple of prices." },
        { id: "M3-T09", s: 1, t: "Future you", q: "Is anything going toward retirement?", why: "Starting small still counts.", talk: "If your job offers a retirement match, do you know how it works?" },
        { id: "M3-T10", t: "The dream", q: "If money weren\u2019t an issue, what would you do?", why: "Dreams are good at pointing to goals.", talk: "Is there a small version you could try this year?" },
        { id: "M3-T11", s: 1, t: "Giving", q: "Is there a person or cause you\u2019d like to help?", why: "Time counts as much as money.", talk: "Pick one, together or each your own." }
      ],
      extraName: "Topic of the month: pick one, or none",
      open: ["What went better than expected this month?", "What would make next month a little easier?", "What would you like to leave for next time?"],
      take: { name: "Our Money Date Card", soloName: "My Money Date Card", why: "Print one each month, or keep the log on the fridge. The tool doesn\u2019t remember last month, so the paper does.", lines: [
        { l: "Coming up next month", kind: "text", quick: 1 },
        { l: "Our one decision, or none", kind: "text", quick: 1 },
        { l: "Something fun, if we feel like it", kind: "text" },
        { l: "Next money date", kind: "date", quick: 1 },
        { l: "Who\u2019s bringing snacks", kind: "text", quick: 1 }
      ] },
      soloSteps: ["Put your next money date on your calendar as a repeating monthly event.", "Put the \u201Ccoming up\u201D costs on a list.", "Take the first small step on your one decision, if you have one.", "Print the 12-month log, and fill in one line a month."],
      steps: ["Put the next money date on the calendar as a repeating monthly event.", "Move the \u201Ccoming up\u201D costs onto a shared list.", "Take the first small step on your one decision, if you have one.", "Print the 12-month log, and fill in one line a month."]
    },
    {
      id: "M4",
      name: "Our Money Rules",
      icon: "list",
      card: "Write your own rules. Not ours. Yours.",
      lesson: "A few clear rules you both like can save a lot of guessing.",
      quickMin: 5,
      fullMin: 25,
      intro: "Most couples already have money rules. They\u2019ve just never said them out loud. (\u201CWait, we don\u2019t split the pizza?\u201D) By the end you\u2019ll have a one-page list in your own words.",
      soloIntro: "What would your own money rules be? Draft them for yourself. You can share them one day, or never.",
      qs: [
        { id: "M4-02", quick: 1, t: "Splitting shared costs", q: "How would you like to split shared costs?", why: "There are several fair ways. Pick the one that sits right with you.", type: "one", opts: ["Half each", "By income: the same share of each person\u2019s pay", "So we each have about the same left over", "A custom split we choose", "From one shared pot"], talk: "What would each of you have left under each option? How does that feel?", solo: "What could you pay each month and still have breathing room?", tool: "split" },
        { id: "M4-03", quick: 1, t: "Our check-in number", q: "For extras you\u2019ve both agreed to share, above what amount would you like a heads-up first?", why: "Only for shared extras, like a new TV. It never covers your own money, or basics like food, medicine, getting around or getting help.", type: "one", opts: ["$50", "$100", "$200", "$500", "$1,000", "No number needed"], talk: "Think of a real shared purchase, like a TV. When would a heads-up be nice? You can also leave this open.", solo: "What size of shared extra would you want to hear about before it happened?" },
        { id: "M4-05", quick: 1, t: "No-questions-asked money", q: "Would you like each person to have money that\u2019s just theirs?", why: "It saves explaining a hobby. With or without a set amount, you each keep your own access to money.", type: "one", opts: ["Yes, the same amount each", "Yes, based on income", "Yes, whatever\u2019s left after shared costs", "We each keep our own money anyway", "No set amount needed"], say: ["The same amount each", "An amount based on income", "Whatever\u2019s left after shared costs", "We each keep our own", "No set amount, and we each keep our own access to money"], talk: "What would money of your own give each of you?", solo: "How much would you like to be able to spend without explaining it to anyone?" },
        { id: "M4-01", t: "Our account setup", q: "Which account setup sounds right to you?", why: "Each one has trade-offs. None says anything about how much you care about each other.", type: "one", opts: ["All joint: simple, shared spending is visible, less that\u2019s only yours", "All separate: more independence, more settling up", "Yours, mine and ours: a bit of both, more accounts to track"], short: ["All joint", "All separate", "Yours, mine and ours"], talk: "What do you like about each setup? What would you want to know before choosing one?", solo: "Which one would let you sleep well? What would you want to be able to see, and to keep private?" },
        { id: "M4-04", t: "What a heads-up means", q: "For those shared extras, what should \u201Cchecking first\u201D mean?", why: "\u201CI texted you\u201D and \u201Cwe decided\u201D are different things.", type: "one", opts: ["A quick text is enough", "A chat before buying", "We both agree first", "It depends on what it is"], talk: "Walk through one example. What would feel respectful to each of you?", solo: "When would a text be plenty? When would you want a real conversation?" },
        { id: "M4-06", t: "Saving", q: "How would you like to save?", why: "A scheduled transfer is one less thing to remember, when there\u2019s room for it.", type: "one", opts: ["A set amount every month", "A share of each paycheck", "Whatever\u2019s left at the end of the month", "Each of us saves on our own"], talk: "Would one shared goal, one each, or both suit you?", solo: "What amount would fit your month? $0 for now is an answer too.", tool: "blueprint" },
        { id: "M4-07", s: 1, t: "Debt from before", q: "How would you like to handle debt either of you had before?", why: "There\u2019s no single right answer, and no need to decide today.", type: "think", nt: "Helping with debt or owing it?", note: DEBT_NOTE, talk: "Handle your own, work on it together, or something in between? You can also leave this one alone.", solo: "What help, if any, would you be comfortable giving? Or getting?" },
        { id: "M4-08", t: "Gifts and holidays", q: "How would you like to handle gifts?", why: "Gift season is where budgets go to party.", type: "one", opts: ["Set a budget each time", "One gift budget for the year", "Each pays for our own gifts", "Take it as it comes"], talk: "What\u2019s the next gift moment on the calendar? And do surprise gifts follow the check-in number?", solo: "What do you usually spend on gifts? What would you like to spend?" },
        { id: "M4-09", t: "Lending and helping", q: "If a friend or relative asked for shared money, what would you like to do?", why: "It\u2019s easier to decide before someone\u2019s waiting for an answer.", type: "one", opts: ["Decide together each time", "Help from our own money, not shared money", "Up to a set amount, then decide together", "Gifts only, no loans"], say: ["We decide together each time", "We help from our own money, not shared money", "Up to a set amount, then we decide together", "We give gifts, not loans"], talk: "What would feel right to each of you? You don\u2019t need to give family reasons.", solo: "What\u2019s your own rule for lending? Has it worked for you?" },
        { id: "M4-10", s: 1, t: "When we disagree", q: "When you see money differently, what helps you?", why: "Everyone disagrees sometimes. Not every one needs a winner.", type: "think", talk: "A day\u2019s break, taking turns to explain, writing it down, or leaving it for now. Say only what you\u2019d like to.", solo: "What helps you feel calm enough to talk? What doesn\u2019t?" },
        { id: "M4-11", t: "Checking our rules", q: "When would you like to look at your rules again?", why: "Rules that fit last year may not fit this one.", type: "one", opts: ["In three months", "In six months", "In a year", "When something big changes"], talk: "Pick any date. You can always decide the rules are fine.", solo: "What change in your life would mean new rules?" }
      ],
      extra: [
        { id: "M4-13", t: "Extra money", q: "What would you like to do with a bonus, a refund or a gift?", why: "Windfalls are more fun without a debate.", talk: "Save it, enjoy it, or some of each? Whose is it to decide?" },
        { id: "M4-14", s: 1, t: "When a rule slips", q: "If one of you forgets a rule, what would you like to happen?", why: "It\u2019ll happen. Kindness makes it easier to mention.", talk: "What would make it easy to say \u201Coops\u201D?" }
      ],
      open: ["Which rule do you already follow without noticing?", "Is there a rule you\u2019d enjoy dropping?", "What would you like to leave open for now?"],
      take: {
        name: "Our Money Rules",
        soloName: "My Money Rules (a draft)",
        why: "Where you both picked the same thing, we\u2019ve suggested it below. Nothing is agreed until you both say so. A blank line can mean anything: different picks, a skip, \u201Cnot sure,\u201D or a line that always starts blank. Change what you like.",
        lines: [
          { l: "We split shared costs", q: "M4-02", quick: 1 },
          { l: "For shared extras, we\u2019d like a heads-up above", q: "M4-03", quick: 1 },
          { l: "Personal money for each of us", q: "M4-05", quick: 1, soloL: "Personal money" },
          { l: "Our account setup", q: "M4-01" },
          { l: "Checking first means", q: "M4-04" },
          { l: "We save", q: "M4-06" },
          { l: "Gifts", q: "M4-08" },
          { l: "If someone asks for shared money", q: "M4-09" },
          { l: "When we see it differently, we might", opts: ["Take a day\u2019s break", "Take turns to explain", "Look for a third option", "Write it down", "Leave it for now"] },
          { l: "Our own rule", kind: "text", quick: 1 },
          { l: "We\u2019ll look at these again on", kind: "date", quick: 1 }
        ],
        foot: "This is a draft. Either of us can change it, or drop it, anytime.",
        privateLine: "Debt isn\u2019t one of these lines, on purpose."
      },
      soloSteps: ["Keep the page somewhere that feels right to you, or don\u2019t keep it at all.", "Try a rule or two for a month before deciding if they work.", "If you\u2019d like to save automatically, set up the first transfer."],
      steps: ["Put the page somewhere you\u2019ll both see it, or keep it private. Up to you.", "Try the rules for a month before deciding if they work.", "If you\u2019d like to save automatically, set up the first transfer.", "Bring one rule to your next Monthly Money Date."]
    },
    {
      id: "M5",
      name: "Share at Your Own Pace",
      icon: "window",
      card: "Prompts for the bigger topics. Say as much or as little as you want.",
      lesson: "You can talk about your money picture a little at a time, and you choose what to share.",
      quickMin: 5,
      fullMin: 25,
      safety: 1,
      together: 1,
      intro: "Prompts to think about, one at a time. There\u2019s nothing to tap or type, so nothing you think or say is recorded here. Keeping something to yourself is always fine.",
      soloIntro: "A quiet look at your own picture. Nothing here has to be shared with anyone.",
      qs: [
        { id: "M5-01", quick: 1, s: 1, t: "Your pace today", q: "How do you feel about talking money today?", why: "Any answer is fine, including \u201Cnot today.\u201D", type: "think", talk: "Go at whichever pace is slower, or save this for another day.", solo: "What would make talking about money feel easier? With whom?" },
        { id: "M5-08", quick: 1, s: 1, t: "The tricky topic", q: "Which money topic feels hardest to talk about?", why: "Naming it is plenty. You don\u2019t have to explain.", type: "think", talk: "Name one, or say \u201Cnot today.\u201D Either is a fine answer.", solo: "What makes it tricky? Would it help to talk to someone you trust, or a nonprofit credit counselor?" },
        { id: "M5-09", quick: 1, s: 1, t: "When things change", q: "If something changed that affected plans you share, how would you like to talk about it?", sq: "If your money changed in a big way, who would you want to talk to, if anyone?", why: "It helps to know what feels comfortable to each of you.", type: "think", talk: "You each choose what to bring up, and when. Nobody owes anybody a report.", solo: "Who would you want to tell first? What would you want to sort out before you did?" },
        { id: "M5-02", s: 1, t: "Income", q: "Would you be comfortable talking about take-home pay?", why: "Shared plans are easier with a rough idea. A range works.", type: "think", talk: "A range works. So does \u201Cnot now.\u201D If someone shares: \u201CThanks for telling me\u201D is a complete reply.", solo: "Do you know your usual take-home pay? If it varies, what\u2019s a quiet month?" },
        { id: "M5-03", s: 1, t: "Debt", q: "Is there anything about debt you\u2019d like to talk about?", why: "Debt is common, and it isn\u2019t a character flaw.", type: "think", nt: "Helping with debt or owing it?", note: DEBT_NOTE, talk: "If someone shares, listen without fixing. Ask whether help would be welcome, or just someone to listen.", solo: "List what you owe and to whom, somewhere private. Which one would feel best to see gone?" },
        { id: "M5-04", s: 1, t: "Savings cushion", q: "How do you feel about your savings for a rainy day?", why: "It\u2019s about how it feels, not how much.", type: "think", talk: "What would \u201Cenough\u201D feel like? No amounts needed.", solo: "What would \u201Cenough to feel calmer\u201D be? What\u2019s a first small step?" },
        { id: "M5-05", s: 1, t: "Credit", q: "How well do you know your own credit?", why: "Lenders may look at it when someone applies to borrow. Checking yours first means fewer surprises.", type: "think", nt: "Reports and scores: what\u2019s the difference?", note: CREDIT_NOTE, talk: "You could each look at your own reports this month. What you share from them is up to you.", solo: "Pick a day to look at your own reports. Check that the accounts are really yours." },
        { id: "M5-07", s: 1, t: "Proud of, working on", q: "What\u2019s a money habit you\u2019re proud of? Is there one you\u2019re working on?", why: "Everyone has some of each.", type: "think", talk: "Share either one, both, or neither.", solo: "Write down one of each. Be as kind as you\u2019d be to a friend." },
        { id: "M5-10", s: 1, t: "Where things are", q: "Would you each like to know where your own important papers are?", sq: "In an emergency, could someone you trust find your important papers?", why: "Think ID, insurance and key documents. Never passwords.", type: "think", talk: "This one is for each of you, separately. You don\u2019t need to say what you have, where it is, or who you\u2019d trust with it.", solo: "Who would you want to be able to find them? That person doesn\u2019t have to be a partner." },
        { id: "M5-11", s: 1, t: "What stays yours", q: "How can you respect each other\u2019s privacy around money?", sq: "Is there money you\u2019d always like to keep as your own?", why: "Sharing some things doesn\u2019t mean sharing everything.", type: "think", talk: "Wanting some privacy, or money of your own, is normal. You don\u2019t need to say what you have, or why.", solo: "Is there money only you can reach? Many people find that reassuring." }
      ],
      extra: [
        { id: "M5-06", s: 1, t: "People who count on you", q: "Is there anyone you support, or expect to?", why: "Only if you\u2019d like to mention it.", talk: "How could your plans leave room for that?" },
        { id: "M5-14", s: 1, t: "Changes ahead", q: "Do you expect anything about your money to change in the next few years?", why: "A rough idea is enough. Nothing here is a promise.", talk: "\u201COne thing that might change is\u2026\u201D" },
        { id: "M5-15", s: 1, t: "The past", q: "Is there anything from your money past you\u2019d like to mention?", why: "Completely up to you. Most people have something, and it can wait.", talk: "If someone shares: \u201CThank you for telling me.\u201D That\u2019s the whole reply." }
      ],
      open: ["What would make money talks feel easier for each of you?", "Is there a topic you\u2019d both be happy to talk about out loud?", "What would you like to leave for another day, or leave alone?"],
      take: { name: "Our Pace Page", soloName: "My Pace Page", why: "This page always starts blank. Fill in only what you\u2019d both be fine seeing on paper.", lines: [
        { l: "Next time, we might talk about", opts: ["The next prompt on the list", "Something lighter", "Whatever feels right on the day"], soloL: "Next, I might look at", quick: 1 },
        { l: "We\u2019ll go", opts: ["One small topic at a time", "A few topics in one sitting", "Only when we both feel like it"], quick: 1, soloL: "I\u2019ll go" },
        { l: "If someone says \u201Cnot today\u201D", opts: ["We stop, no reasons needed", "We swap to something lighter", "We pick another day"], quick: 1, soloL: "If I\u2019m not in the mood" },
        { l: "We\u2019ll try again on", kind: "date", quick: 1, soloL: "I\u2019ll come back to this on" }
      ] },
      soloSteps: ["Look at your own credit reports, free, at AnnualCreditReport.com. They don\u2019t normally include a score.", "If it\u2019s safe for you, make a private list of where your papers are. No passwords or balances on it.", "If you want help with debt, a nonprofit credit counselor is one place to ask."],
      steps: ["Look at your own credit reports, free, at AnnualCreditReport.com. They don\u2019t normally include a score.", "If it\u2019s safe for you, each make your own private list of where your papers are. No passwords or balances on it, and no need to share it.", "Keep some time between talks. People often share a little at a time.", "If you want help with debt, a nonprofit credit counselor is one place to ask."]
    }
  ], TOOLS = {
    split: { name: "Split Calculator", line: "Curious what each split leaves you with? Our Split Calculator does the math.", keeps: "It doesn\u2019t save or send your numbers either.", url: "../split/" },
    blueprint: { name: "Savings Blueprint", line: "Want to turn a goal into a week-by-week plan? That\u2019s what our Savings Blueprint does.", keeps: `Unlike this page, it saves your plan on your device. ${BLUEPRINT_NOTE}`, url: "../../blueprint/" },
    workbook: { name: "Workbook", line: "Prefer paper? Our free Workbook has printable pages for tracking savings.", keeps: "", url: "../../workbook/" }
  };

  // src/moneytalk/model.ts
  var fresh = () => ({ scr: "welcome", m: null, mode: null, round: "quick", p: 0, i: 0, ans: [{}, {}], shown: [], ci: 0, peek: !1, lines: {}, did: [] }), topicOf = (s) => {
    let t = TOPICS.find((x) => x.id === s.m);
    if (!t) throw new Error("no topic chosen");
    return t;
  }, questionOf = (s, id) => {
    let q = topicOf(s).qs.find((x) => x.id === id);
    if (!q) throw new Error(`no question ${id}`);
    return q;
  }, roundQuestions = (s) => topicOf(s).qs.filter((q) => s.round === "full" || s.round === "quick" == !!q.quick), turnQuestions = (s) => roundQuestions(s).filter((q) => s.mode !== "solo" || q.type !== "think"), options = (q) => [...q.opts ?? [], ...(q.type === "one" || q.type === "scale") && q.ns !== 0 ? [NOT_SURE] : []], label = (q, i) => q.short?.[i] ?? options(q)[i], pageWording = (q, i) => q.say?.[i] ?? label(q, i), open = (x) => x === "Something else" || x === NOT_SURE, pair = (qs, a, b, mode) => qs.map((q) => {
    let x = a[q.id], y = b[q.id];
    return q.type === "think" ? { id: q.id } : mode === "one" ? x && y ? { id: q.id, a: x, b: y } : { id: q.id } : x ? { id: q.id, a: x } : { id: q.id };
  }), compare = (s) => {
    s.shown = pair(roundQuestions(s), s.ans[0], s.ans[1], s.mode), s.did = s.did.concat(s.shown), s.ans = [{}, {}], s.ci = 0, s.peek = !1;
  }, pageLines = (s) => topicOf(s).take.lines.filter((l) => s.round !== "quick" || l.quick), lineLabel = (l, solo2) => solo2 ? l.soloL ?? l.l.replace(/^We’ll see/, "I\u2019ll see").replace(/^We’ll/, "I\u2019ll").replace(/^We /, "I\u2019d like to ").replace(/\bwe’ll\b/g, "I\u2019ll").replace(/\bwe’d\b/g, "I\u2019d").replace(/\bwe\b/g, "I").replace(/\bours\b/g, "mine").replace(/\bOur\b/g, "My").replace(/\bour\b/g, "my").replace(" (each of you)", "") : l.l, lineOptions = (s, l) => {
    if (l.opts) return [...l.opts];
    let q = questionOf(s, l.q);
    return options(q).map((_, i) => pageWording(q, i)).filter((x) => !open(x));
  }, lineValue = (s, l) => {
    if (l.l in s.lines) return s.lines[l.l];
    if (!l.q || s.mode === "two") return "";
    let c = s.did.find((d) => d.id === l.q);
    if (!c?.a) return "";
    let q = questionOf(s, l.q);
    return (s.mode === "solo" ? c.a : c.a.filter((i) => c.b?.includes(i))).map((i) => pageWording(q, i)).filter((x) => !open(x))[0] ?? "";
  }, lineText = (l, v) => {
    if (l.kind !== "date" || !/^\d{4,6}-\d\d-\d\d$/.test(v)) return v;
    let [y, m, d] = v.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  }, pageName = (s) => s.mode === "solo" ? topicOf(s).take.soloName : topicOf(s).take.name, pageText = (s) => [pageName(s), DRAFT, ...pageLines(s).map((l) => {
    let v = lineValue(s, l);
    return `${lineLabel(l, s.mode === "solo")}: ${v ? lineText(l, v) : "______"}`;
  })].join(`
`);

  // src/moneytalk/print.ts
  var esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]), head = '<div class="ph"><b>Money Talk \xB7 The Expensive Banana</b><span>theexpensivebanana.com</span></div>', foot = `<div class="box">Printed pages are private papers: keep them safe, or shred them. This is general information, not financial, legal or tax advice.<br>${esc(SAFETY.short)}</div>`, NOTHING_TO_PRINT = "<p>To print, use the print buttons on the page. This keeps your answers off paper.</p>", keptPage = (s) => {
    let solo2 = s.mode === "solo", t = topicOf(s).take;
    return `<div class="big">${head}<h1>${esc(pageName(s))}</h1><p>${esc(DRAFT)}</p>${pageLines(s).map((l) => {
      let v = lineValue(s, l);
      return `<div class="pl"><i>${esc(lineLabel(l, solo2))}</i>${v ? `<b>${esc(lineText(l, v))}</b>` : "<u></u>"}</div>`;
    }).join("")}${t.foot && !solo2 ? `<p>${esc(t.foot)}</p>` : ""}</div>`;
  }, worksheet = (s) => {
    let m = topicOf(s), one = (q) => `<div class="pq"><b>${esc(q.q)}</b><em>${esc(q.why)}</em>${q.type === "think" ? `<div>${esc(q.talk)}</div>${q.s ? "" : '<u class="wl"></u>'}` : `<div class="bx">${options(q).map((o) => `<span>${esc(o)}</span>`).join("")}</div>`}</div>`;
    return `${head}<h1>${esc(m.name)}</h1><p>One copy each. Fill in what you like, skip the rest, and share only what you want to.${m.qs.some((q) => q.s) ? " Personal questions are here to think about. There\u2019s no need to write anything down." : ""}</p>` + (m.safety ? `<div class="box"><b>${esc(SAFETY.h)}.</b> ${esc(SAFETY.short)}<br><b>Please don\u2019t write account numbers, passwords or balances on this page.</b></div>` : "") + `<h2>Quick Start</h2>${m.qs.filter((q) => q.quick).map(one).join("")}<h2>Want to keep going?</h2>${m.qs.filter((q) => !q.quick).map(one).join("")}<h2>${esc(m.extraName ?? "More to talk about, if you\u2019d like")}</h2>${m.extra.map((x) => `<div class="pq"><b>${esc(x.q)}</b><em>${esc(x.talk)}</em></div>`).join("")}<h2>If you\u2019d like a next step</h2><ul class="ck">${m.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${m.stepsSrc ? `<p>${esc(m.stepsSrc)}</p>` : ""}${foot}<div class="big brk">${head}<h1>${esc(m.take.name)}</h1><p>${esc(DRAFT)}</p>${m.take.lines.map((l) => `<div class="pl"><i>${esc(l.l)}</i><u></u></div>`).join("")}<p>${esc(m.take.foot ?? "Change it whenever you like.")}</p></div>`;
  }, yearLog = () => `${head}<h1>Our Money Date Log</h1><p>One line a month. Missed one? Skip a line and carry on.</p><table><thead><tr><th>Date</th><th>How we felt</th><th>How the goal\u2019s going</th><th>One decision</th><th>Something fun</th><th>Next date</th></tr></thead><tbody>${"<tr><td></td><td></td><td></td><td></td><td></td><td></td></tr>".repeat(12)}</tbody></table>`;

  // src/moneytalk/app.ts
  var NEUTRAL = "https://www.weather.gov/", WHO = ["Gold", "Blue"], S = fresh(), $ = (id) => document.getElementById(id), app = $("app"), safety = $("safety"), M = () => topicOf(S), solo = () => S.mode === "solo", tog = () => !!M().together, Q = (id) => questionOf(S, id), qt = (q) => solo() && q.sq ? q.sq : q.q, lab = label, opts = options, turnQs = () => turnQuestions(S), lines = () => pageLines(S), val = (l) => lineValue(S, l), lbl = (l) => lineLabel(l, solo());
  function wipe() {
    safety.open && safety.close(), S = fresh(), app.textContent = "", $("print").textContent = "", safety.textContent = "";
  }
  function leave() {
    wipe();
    for (let i of ["bar", "foot"]) $(i).hidden = !0;
    document.body.className = "gone", location.replace(NEUTRAL);
  }
  var lastEsc = 0;
  document.addEventListener("keydown", function(ev) {
    if (ev.key !== "Escape" || ev.repeat) return;
    let t = Date.now();
    t - lastEsc < 1500 ? (lastEsc = 0, leave()) : lastEsc = t;
  });
  window.addEventListener("pagehide", wipe);
  window.addEventListener("pageshow", function(ev) {
    if (ev.persisted) {
      for (let i of ["bar", "foot"]) $(i).hidden = !1;
      document.body.className = "", wipe(), go("welcome");
    }
  });
  var IC = {
    key: '<path d="M4 13 14 5l10 8v11H4z"/><path d="M11 24v-7h6v7"/>',
    rings: '<circle cx="10" cy="17" r="7"/><circle cx="18" cy="17" r="7"/><path d="m15 6 3 4 3-4-1.500-2h-3z"/>',
    mug: '<path d="M5 9h14v11a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><path d="M19 12h2a3 3 0 0 1 0 7h-2M9 5V3M14 5V3"/>',
    list: '<path d="M6 3h16v22H6z"/><path d="M10 9h8M10 14h8M10 19h5"/>',
    window: '<path d="M3 6h15v10H9l-4 4v-4H3z"/><path d="M21 11h4v9h-2v4l-4-4h-7v-1"/>',
    together: '<rect x="3" y="5" width="9" height="18" rx="2"/><rect x="16" y="5" width="9" height="18" rx="2"/>',
    one: '<rect x="8" y="3" width="12" height="22" rx="3"/><path d="M12.500 21h3"/>',
    two: '<rect x="3" y="5" width="9" height="18" rx="2"/><rect x="16" y="5" width="9" height="18" rx="2"/>',
    solo: '<circle cx="14" cy="9" r="5"/><path d="M4 25c0-6 4-9 10-9s10 3 10 9"/>',
    paper: '<path d="M6 3h11l5 5v17H6z"/><path d="M17 3v5h5M10 13h8M10 18h8"/>'
  };
  function ic(n) {
    return '<span class="ic" aria-hidden="true"><svg viewBox="0 0 28 28" fill="none" stroke="#24242F" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round">' + IC[n] + "</svg></span>";
  }
  function btn(a, t, c) {
    return '<button type="button" class="btn ' + (c || "") + '" data-go="' + a + '">' + t + "</button>";
  }
  function who(p) {
    return '<span class="who ' + (p ? "blue" : "") + '"><i aria-hidden="true"></i>' + WHO[p] + "</span>";
  }
  function est(n) {
    return "about " + n + " minutes (our estimate)";
  }
  function toolCard(k) {
    let t = k && TOOLS[k];
    return t ? '<p class="tool"><b>Optional.</b> ' + esc(t.line) + (t.keeps ? " " + esc(t.keeps) : "") + ' <a href="' + t.url + '" target="_blank" rel="noopener noreferrer">Open the ' + esc(t.name) + '<span class="vh"> in a new tab</span></a><small>Opens in a new tab. Nothing you picked here goes with you.</small></p>' : "";
  }
  function moreBlock() {
    if (S.round !== "quick") return "";
    let n = M().qs.filter(function(q) {
      return !q.quick;
    }).length;
    return '<div class="more"><p class="muted">' + (S.mode === "one" && !tog() ? esc(HANDOVER_MORE) : S.mode === "two" ? "They\u2019re all new. You\u2019d each answer on your own phone again." : "They\u2019re all new.") + "</p>" + btn("more", "Keep going: " + n + " more", "alt") + "</div>";
  }
  function noteHtml(q) {
    return q.note ? "<details><summary>" + esc(q.nt) + "</summary><div><p>" + esc(q.note) + "</p>" + (q.src ? '<p class="src">' + esc(q.src) + "</p>" : "") + "</div></details>" : "";
  }
  function safetyBlock() {
    let s = SAFETY;
    return '<div class="safe"><h2>' + esc(s.h) + "</h2>" + s.body.map(function(p) {
      return "<p>" + esc(p) + "</p>";
    }).join("") + '<ul class="routes">' + s.routes.map(function(r) {
      return '<li><a href="' + r[2] + '" rel="noopener noreferrer"' + (r[2][0] === "h" ? ' target="_blank"' : "") + "><span>" + esc(r[0]) + "</span><b>" + esc(r[1]) + "</b></a></li>";
    }).join("") + "</ul>" + s.after.map(function(p) {
      return '<p class="muted">' + esc(p) + "</p>";
    }).join("") + "</div>";
  }
  function privacyBlock() {
    return '<div class="pv">' + PRIVACY.map(function(p) {
      return "<div><b>" + esc(p[0]) + "</b>" + esc(p[1]) + "</div>";
    }).join("") + "</div>";
  }
  var V = {
    welcome: function() {
      return '<div class="hero"><div class="in"><h1 tabindex="-1">' + HEAD.h1.map(esc).join("<br>") + '</h1><p class="lede">' + esc(HEAD.lede) + "</p><p>" + esc(HEAD.promise) + "</p>" + btn("topics", "Pick a topic") + '</div></div><div class="note"><p><b>Need to leave quickly?</b> \u201CLeave now\u201D is at the top of every screen. It clears this page and goes to a weather website. It can\u2019t erase your browser history, or control what your device keeps.</p></div><h2>How it works</h2><ol class="how">' + HOW.map(function(h, i) {
        return '<li><i aria-hidden="true">' + (i + 1) + "</i><div><b>" + esc(h[0]) + "</b><span>" + esc(h[1]) + "</span></div></li>";
      }).join("") + '</ol><div class="note"><p>' + esc(STAT.text) + '</p><p class="src">' + esc(STAT.src) + '</p></div><p class="muted">This is a conversation tool, not financial, legal or tax advice.</p>';
    },
    topics: function() {
      return '<h1 tabindex="-1">What would you like to talk about?</h1><p>Start anywhere. Each one works on its own.</p><ul class="pick">' + TOPICS.map(function(m) {
        return '<li><button type="button" class="tile" data-m="' + m.id + '">' + ic(m.icon) + "<span><b>" + esc(m.name) + "</b><span>" + esc(m.card) + "</span></span></button></li>";
      }).join("") + "</ul>" + btn("welcome", "Back", "soft");
    },
    format: function() {
      let f = FORMATS;
      return '<h1 tabindex="-1">How would you like to do this?</h1><p>' + esc(M().name) + '</p><ul class="pick">' + (tog() ? ["together", "solo"] : ["one", "two", "solo"]).map(function(k) {
        return '<li><button type="button" class="tile" data-mode="' + k + '">' + ic(k) + "<span><b>" + esc(f[k][0]) + "</b><span>" + esc(f[k][1]) + "</span></span></button></li>";
      }).join("") + '<li><button type="button" class="tile plain" data-print="sheet">' + ic("paper") + "<span><b>" + esc(f.paper[0]) + "</b><span>" + esc(f.paper[1]) + '</span></span></button></li></ul><p class="status" role="status" id="st"></p>' + btn("topics", "Back", "soft");
    },
    ready: function() {
      let m = M(), n = m.qs.length, prompts = m.qs.filter((q) => q.type === "think").length, qk = m.qs.filter(function(q) {
        return q.quick;
      }).length;
      return '<h1 tabindex="-1">' + esc(m.name) + '</h1><p class="lede">' + esc(solo() ? m.soloIntro : m.intro) + "</p>" + (solo() ? "" : '<p class="note"><b>' + esc(CONSENT) + "</b></p>") + (m.safety && solo() ? safetyBlock() : "") + '<button type="button" class="btn" data-len="quick">Quick Start: ' + qk + ' questions</button><button type="button" class="btn alt" data-len="full">All ' + n + " questions</button>" + (solo() && prompts && prompts < n ? '<p class="muted">All ' + n + " means " + (n - prompts) + " to answer, then " + prompts + " to just think about.</p>" : "") + '<p class="muted">Use the Back button on the page. Your browser\u2019s Back can lose your answers.</p><p class="muted">Quick Start takes ' + est(m.quickMin) + ". The full set takes " + est(m.fullMin) + ". You can start small and keep going.</p>" + (S.mode === "one" ? '<p class="note">One of you is <b>Gold</b>, the other is <b>Blue</b>. Gold goes first. No names needed. Starting with all ' + n + ' means one hand-over. Quick Start and then the rest means two.</p><p class="muted">' + esc(INFER) + "</p>" : "") + (S.mode === "together" ? '<p class="note">Nothing to tap, so nothing is recorded and there\u2019s no hand-over. \u201CNext\u201D is always fine, no reason needed.' + (m.safety ? " You can also choose \u201COn my own\u201D and read the prompts by yourself first." : "") + "</p>" : "") + (S.mode === "two" ? '<p class="note">Open this same page on both phones, pick the same topic, and answer apart. The phones never connect to each other.</p>' : "") + (solo() ? "" : "<details><summary>Four small things that help</summary><div>" + TIPS.map(function(t) {
        return "<p>" + esc(t) + "</p>";
      }).join("") + "</div></details>") + btn("format", "Back", "soft");
    },
    q: function() {
      let qs = turnQs(), q = qs[S.i], a = S.ans[S.p][q.id], o = opts(q), h = "";
      return h += '<div class="topline"><span>' + (S.round === "quick" ? "Quick Start \xB7 " : "") + (S.i + 1) + " of " + qs.length + "</span>" + (S.mode === "one" ? who(S.p) : "<span>Just you</span>") + '</div><h1 tabindex="-1" id="qh">' + esc(qt(q)) + '</h1><p class="why" id="qw">' + esc(q.why) + "</p>", q.type === "think" ? h += '<div class="note"><p><b>Just something to think about.</b> ' + esc(THINK) + "</p></div>" : h += '<fieldset aria-labelledby="qh" aria-describedby="qw"><div class="opts">' + o.map(function(t, i) {
        return '<label class="opt"><input type="' + (q.type === "many" ? "checkbox" : "radio") + '" name="o" value="' + i + '" autocomplete="off"' + (a && a.indexOf(i) >= 0 ? " checked" : "") + "><span>" + esc(t) + "</span></label>";
      }).join("") + '</div></fieldset><p class="status" role="status" id="st" hidden></p>' + (S.mode === "one" ? '<p class="seen">' + esc(SEEN) + "</p>" : ""), h += '<div class="nav">' + (S.i || S.p === 0 && S.round !== "rest" ? btn("prev", "Back", "alt") : "") + btn("next", S.i === qs.length - 1 ? "Finish" : "Next") + "</div>" + (q.type === "think" ? "" : '<button type="button" class="link skip" data-go="skip">Skip this one</button>'), h;
    },
    pass: function() {
      return '<div class="curtain"><svg viewBox="0 0 150 110" fill="none" stroke="#F5C93A" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="14" width="46" height="82" rx="10"/><path d="M24 84h14"/><path d="M70 55h66M116 34l22 21-22 21"/></svg><h1 tabindex="-1">Your turn is done.<br>Pass the phone to Blue.</h1><p>Gold\u2019s answers are hidden. Blue answers the same questions, then you talk.</p>' + btn("blue", "I\u2019m Blue, let\u2019s go") + "</div>";
    },
    sit: function() {
      return '<div class="curtain"><h1 tabindex="-1">That\u2019s both of you.</h1><p>Sit side by side, get comfortable, and have a look together.</p><p>You don\u2019t have to settle anything today, and you can pass on any of it.</p>' + btn("cmp", "Look together") + "</div>";
    },
    cmp: function() {
      let c = S.shown[S.ci], q = Q(c.id), h = '<div class="topline"><span>' + (solo() ? "Your thoughts" : tog() ? "Together" : "Look together") + '</span></div><h1 tabindex="-1">' + esc(qt(q)) + "</h1>" + (tog() ? '<p class="why">' + esc(q.why) + "</p>" : ""), li = function(v) {
        return v.length > 1 ? "<ul>" + v.map(function(i) {
          return "<li>" + esc(lab(q, i)) + "</li>";
        }).join("") + "</ul>" : esc(lab(q, v[0]));
      };
      return solo() && c.a && (h += '<div class="bub"><div class="b a"><small>You picked</small>' + li(c.a) + "</div></div>"), S.mode === "two" && q.type !== "think" && (h += S.peek ? '<div class="bub"><div class="b a"><small>On this phone</small>' + (c.a ? li(c.a) : "Say it out loud, or pass.") + "</div></div>" : btn("peek", "Show my pick", "alt")), S.mode === "one" && c.a && (h += '<div class="bub"><div class="b a"><small>Gold</small>' + li(c.a) + '</div><div class="b bb"><small>Blue</small>' + li(c.b) + "</div></div>"), h += '<div class="talk"><b class="k">' + (solo() ? "Something to think about" : esc(TALK_LABEL)) + "</b><p>" + esc(solo() ? q.solo : q.talk) + "</p></div>" + noteHtml(q) + toolCard(q.tool), h += '<div class="nav">' + (S.ci ? btn("cprev", "Back", "alt") : "") + btn("cnext", "Next") + "</div>", h;
    },
    open: function() {
      let m = M();
      return '<h1 tabindex="-1">' + (solo() ? "A few more to think about" : "A few more to talk about") + "</h1><p>" + (solo() ? "Pick one, or none." : "Pick one, or none. ") + '</p><ul class="starters">' + (solo() ? [
        "What did you notice about your own answers?",
        "What would you like to find out next?",
        "Is there someone you\u2019d like to talk to about this, or would you rather keep it to yourself?"
      ] : m.open).map(function(t) {
        return "<li>" + esc(t) + "</li>";
      }).join("") + "</ul>" + btn("take", "Make " + (solo() ? "my" : "our") + " page") + moreBlock() + btn("done", "Finish here", "soft");
    },
    take: function() {
      let t = M().take;
      return '<h1 tabindex="-1">' + esc(pageName(S)) + "</h1><p>" + esc(solo() ? lines().some((l) => val(l)) ? "We\u2019ve started it with your picks. Change any of them, or leave them blank." : "Fill in what you like. A blank line is fine." : t.why) + "</p>" + (S.mode === "two" ? '<p class="note">Fill this in together on one phone.</p>' : "") + (lines().some(function(l) {
        return l.kind === "text";
      }) ? '<p class="muted">' + esc(ONLY_WRITE) + "</p>" : "") + '<div class="sheet">' + lines().map(function(l, i) {
        let id = "l" + i, v = val(l), lb = '<label for="' + id + '">' + esc(lbl(l)) + "</label>";
        if (l.kind === "date") return '<div class="ln">' + lb + '<input type="date" id="' + id + '" data-l="' + i + '" autocomplete="off" value="' + esc(v) + '"></div>';
        if (l.kind === "text")
          return '<div class="ln">' + lb + '<input type="text" maxlength="60" id="' + id + '" data-l="' + i + '" autocomplete="off" autocapitalize="sentences" value="' + esc(v) + '"></div>';
        let o = lineOptions(S, l);
        return v && o.indexOf(v) < 0 && (o = [v].concat(o)), '<div class="ln">' + lb + '<select id="' + id + '" data-l="' + i + '" autocomplete="off"><option value="">Leave blank for now</option>' + o.map(function(x) {
          return "<option" + (x === v ? " selected" : "") + ">" + esc(x) + "</option>";
        }).join("") + "</select></div>";
      }).join("") + (t.privateLine ? '<p class="foot">' + esc(t.privateLine) + "</p>" : "") + "</div>" + btn("page", "See the page") + btn("done", "Finish without a page", "alt") + btn("openback", "Back", "soft");
    },
    page: function() {
      let t = M().take;
      return '<h1 tabindex="-1">Here it is.</h1><div class="sheet"><h2>' + esc(pageName(S)) + '</h2><p class="muted">' + esc(DRAFT) + "</p>" + lines().map(function(l) {
        let v = val(l);
        return '<div class="ln"><span class="lb">' + esc(lbl(l)) + "</span>" + (v ? '<span class="val">' + esc(lineText(l, v)) + "</span>" : '<span class="blank"><span class="vh">Left blank</span></span>') + "</div>";
      }).join("") + (t.foot && !solo() ? '<p class="foot">' + esc(t.foot) + "</p>" : "") + '</div><p class="muted">' + esc(KEEP_CARE) + '</p><button type="button" class="btn" data-print="page">Print this page</button><button type="button" class="btn alt" data-copy>Copy this page</button><p class="status" role="status" id="st"></p><p class="muted">Only what you see on this page is printed or copied. The personal questions are never part of it.</p>' + btn("done", "Next") + btn("take", "Change something", "soft");
    },
    done: function() {
      let m = M();
      return (m.safety ? '<h1 tabindex="-1">That\u2019s plenty for today.</h1><p>You can come back to any of this, or leave it here.</p>' : '<div class="done"><h1 tabindex="-1">Nice work.</h1><p>Starting is often the hard part, and you\u2019ve started.</p></div>') + '<h2>If you\u2019d like a next step</h2><ul class="steps">' + (solo() ? m.soloSteps : m.steps).map(function(s) {
        return "<li><span>" + esc(s) + "</span></li>";
      }).join("") + "</ul>" + (m.stepsSrc ? '<p class="src">' + esc(m.stepsSrc) + "</p>" : "") + moreBlock() + "<h2>" + esc(m.extraName || "More to talk about, if you\u2019d like") + "</h2>" + m.extra.map(function(x) {
        return "<details><summary>" + esc(x.t) + "</summary><div><p><b>" + esc(x.q) + "</b></p><p>" + esc(x.why) + "</p><p>" + esc(x.talk) + "</p></div></details>";
      }).join("") + "<h2>Free tools, if they\u2019d help</h2>" + Object.keys(TOOLS).map((k) => toolCard(k)).join("") + '<button type="button" class="btn alt" data-print="sheet">Print a blank worksheet</button>' + (S.m === "M3" ? '<button type="button" class="btn alt" data-print="log">Print the 12-month log</button>' : "") + '<p class="status" role="status" id="st"></p>' + btn("clear", "Clear answers and finish");
    },
    bye: function() {
      return '<h1 tabindex="-1">All cleared.</h1><p class="lede">Your answers are gone from this page. Anything you printed or copied is still where you put it.</p>' + btn("topics", "Pick another topic") + btn("welcome", "Back to the start", "soft");
    }
  };
  function draw() {
    app.className = S.scr === "welcome" ? "wide" : "", app.innerHTML = (V[S.scr] || V.welcome)(), $("foot").hidden = !1, window.scrollTo(0, 0);
    let h = app.querySelector("h1");
    h && h.focus({ preventScroll: !0 });
  }
  function go(s) {
    S.scr = s, draw();
  }
  function keep() {
    let q = turnQs()[S.i];
    if (q.type === "think") return;
    let v = [...app.querySelectorAll("input[name=o]:checked")].map((x) => +x.value);
    v.length ? S.ans[S.p][q.id] = v : delete S.ans[S.p][q.id];
  }
  function start(r) {
    if (S.round = r, S.p = 0, S.i = 0, S.ans = [{}, {}], tog() || !turnQs().length)
      return compare(S), go("cmp");
    go("q");
  }
  function advance() {
    if (S.i < turnQs().length - 1)
      return S.i++, draw();
    if (S.mode === "one" && S.p === 0) return go("pass");
    compare(S), go(S.mode === "one" ? "sit" : "cmp");
  }
  var A = {
    next: function() {
      keep(), advance();
    },
    skip: function() {
      delete S.ans[S.p][turnQs()[S.i].id], advance();
    },
    prev: function() {
      keep(), S.i ? (S.i--, draw()) : S.p === 1 || S.round === "rest" ? draw() : (S.ans = [{}, {}], go("ready"));
    },
    blue: function() {
      S.p = 1, S.i = 0, go("q");
    },
    cnext: function() {
      S.peek = !1, S.ci < S.shown.length - 1 ? (S.ci++, go("cmp")) : go("open");
    },
    cprev: function() {
      S.peek = !1, S.ci--, draw();
    },
    peek: function() {
      S.peek = !0, draw();
    },
    more: function() {
      start("rest");
    },
    openback: function() {
      go("open");
    },
    clear: function() {
      wipe(), go("bye");
    },
    topics: function() {
      S = fresh(), go("topics");
    },
    welcome: function() {
      S = fresh(), go("welcome");
    }
  };
  document.addEventListener("click", function(ev) {
    let t = ev.target.closest("button");
    if (!t) return;
    let d = t.dataset;
    if ("leave" in d) return leave();
    if ("safety" in d) {
      let s = safety;
      s.innerHTML = '<div class="bar"><span class="logo">Money Talk</span><button class="leave" type="button" data-leave>Leave now <b aria-hidden="true">\xD7</b></button></div><div class="in"><h1 id="sfh" tabindex="-1">Privacy, safety and support</h1>' + privacyBlock() + safetyBlock() + '<button type="button" class="btn" data-close>Close</button></div>', s.showModal(), s.scrollTop = 0, $("sfh").focus();
      return;
    }
    if ("close" in d) return safety.close();
    if (d.m)
      return S = fresh(), S.m = d.m, go("format");
    if (d.mode)
      return S.mode = d.mode, go("ready");
    if (d.len) return start(d.len === "full" ? "full" : "quick");
    if (d.print) return print(d.print);
    if ("copy" in d) {
      let st = $("st"), tx = pageText(S), ok = function() {
        st.textContent = "Copied. It stays on your clipboard until you copy something else.";
      }, no = function() {
        st.textContent = "Copying didn\u2019t work here. You can print the page or take a screenshot.";
      };
      try {
        navigator.clipboard.writeText(tx).then(ok, no);
      } catch {
        no();
      }
      return;
    }
    d.go && (A[d.go] ? A[d.go]() : go(d.go));
  });
  app.addEventListener("change", function(ev) {
    let t = ev.target;
    if (t.dataset.l != null && t.dataset.l !== "") {
      S.lines[lines()[+t.dataset.l].l] = t.value;
      return;
    }
    if (t.name === "o" && t.type === "checkbox") {
      let q = turnQs()[S.i], n = app.querySelectorAll("input[name=o]:checked").length, st = $("st");
      st.hidden = !0, q.max && n > q.max && (t.checked = !1, st.hidden = !1, st.textContent = "Up to " + q.max + ". Untick one to swap.");
    }
  });
  app.addEventListener("input", function(ev) {
    let t = ev.target;
    t.dataset.l != null && t.tagName === "INPUT" && (S.lines[lines()[+t.dataset.l].l] = t.value);
  });
  function print(k) {
    $("print").innerHTML = k === "log" ? yearLog() : k === "page" ? keptPage(S) : worksheet(S), window.print();
  }
  window.addEventListener("afterprint", () => {
    $("print").innerHTML = NOTHING_TO_PRINT;
  });
  $("print").innerHTML = NOTHING_TO_PRINT;
  draw();
})();
