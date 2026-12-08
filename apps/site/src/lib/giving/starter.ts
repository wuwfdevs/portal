// The starting content of the Giving pages global: the reviewed boards' wording (14, 14b, 14c, 14d), written once by the
// `giving_pages` migration. After that the admin owns it; nothing reads this file at runtime. Edit copy in the admin, not here.
//
// Three things are deliberately not here, because nothing confirms them: the donation form's address (the Give button is not shown, and
// the page says to call, until it is entered), whether that form takes the amount from the link (off), and a confirmed Member Services
// address (the board's is used; see the roadmap's pre-launch list). The boards' bracketed review notes are not here either.

import type { SupportPage } from './legacy-global'

const rows = <K extends string>(key: K, texts: string[]) => texts.map((t) => ({ [key]: t }) as Record<K, string>)

export const GIVING_STARTER: Partial<Omit<SupportPage, 'id' | 'updatedAt' | 'createdAt'>> = {
  phone: '850 473-7433',
  email: 'lolly@wuwf.org',
  mailingAddress: '11000 University Parkway, Building 88, Pensacola, FL 32514',
  serviceLine: 'WUWF Public Media is a service of the University of West Florida. Gifts are tax-deductible as allowed by law.',
  nav: { title: 'Ways to give', give: 'Membership', legacy: 'Leave a legacy', ways: 'Other ways to give' },
  donationForm: { prefill: false, notSetUp: 'Online giving is being set up. To give today, call {phone}.' },
  membersListeningLevel: 'a sustaining membership of $10 a month or more',

  levels: [
    {
      name: 'Member',
      amount: '$5 a month',
      minimumMonthly: 5,
      description: 'Support starts at $5 a month and keeps the newsroom, the stations and the shows going.',
      benefits: rows('text', ['A thank-you and a tax receipt', 'Supports the newsroom, the stations and the shows']),
      giftBenefits: rows('text', ['A thank-you and a tax receipt', 'Supports the newsroom, the stations and the shows']),
      emphasis: 'standard',
    },
    {
      name: 'Sustaining Member',
      amount: '$10 a month or more',
      minimumMonthly: 10,
      description: 'From $10 a month you get the NPR+ Podcast Bundle, and members-only episodes of WUWF originals in your own private feed.',
      benefits: rows('text', ['NPR+ Podcast Bundle: sponsor-free listening and bonus episodes', 'Renews automatically; change it anytime']),
      giftBenefits: rows('text', ['A thank-you and a tax receipt', 'NPR+ Podcast Bundle: sponsor-free listening']),
      emphasis: 'featured',
    },
    {
      name: 'Day Sponsor',
      amount: '$15 a month or more',
      minimumMonthly: 15,
      description: 'Everything in Sustaining, plus short personal messages on 88.1 on days you choose.',
      benefits: rows('text', ['Everything in Sustaining', 'A short personal message on 88.1 on a day you choose: one at $15 or $20 a month, two at $30, three at $50']),
      giftBenefits: rows('text', ['A thank-you and a tax receipt', 'NPR+ Podcast Bundle: sponsor-free listening', '{messages} on 88.1, on days you choose']),
      emphasis: 'standard',
    },
    {
      name: 'Crystal Circle',
      amount: '$100 a month or more',
      minimumMonthly: 100,
      description: 'Everything above, with station communications, invitations and recognition for leadership giving.',
      benefits: rows('text', ['Everything above, with four messages a year', 'Station communications, invitations and recognition for leadership giving']),
      giftBenefits: rows('text', ['A thank-you and a tax receipt', 'NPR+ Podcast Bundle: sponsor-free listening', '{messages} on 88.1, on days you choose', 'Crystal Circle: station communications, invitations and recognition']),
      emphasis: 'leadership',
    },
  ],
  messageTiers: [
    { yearly: 180, count: 1 },
    { yearly: 360, count: 2 },
    { yearly: 600, count: 3 },
    { yearly: 1200, count: 4 },
  ],

  give: {
    hero: {
      eyebrow: 'Give to WUWF',
      title: 'Local news, NPR and music, paid for by the people who use them.',
      body: 'WUWF is on the air in Northwest Florida every day because neighbors choose to chip in. A monthly gift is the most useful way to give: it lets the station plan.',
      assurances: rows('text', ['Tax-deductible as allowed by law', 'Change or stop anytime', 'Questions? 850 473-7433']),
    },
    card: {
      monthlyLabel: 'Monthly',
      monthlySub: 'Most useful',
      onceLabel: 'One time',
      onceSub: 'Give once',
      monthlyAmounts: [5, 10, 15, 20, 30, 50, 100].map((amount) => ({ amount })),
      onceAmounts: [60, 120, 180, 360, 600, 1200].map((amount) => ({ amount })),
      monthlyDefault: 10,
      onceDefault: 120,
      otherLabel: 'Other',
      titleMonthly: 'At {amount} a month',
      titleOnce: 'At {amount}',
      messageOne: 'A short personal message',
      messageMany: '{count} short personal messages',
      anyTitle: 'Any amount helps',
      anyBenefits: rows('text', ['Choose your own amount on the form.', 'A thank-you and a tax receipt.']),
      ctaMonthly: 'Give {amount} a month',
      ctaOnce: 'Give {amount}',
      ctaOther: 'Give another amount',
      noteWithPrefill: 'Next, a short secure form with your amount already chosen. A receipt and thank-you follow by email.',
      noteWithoutPrefill: 'Next, a short secure form where you enter your gift. A receipt and thank-you follow by email.',
    },
    where: {
      show: true,
      eyebrow: 'Where your gift goes',
      title: 'A gift stays in Northwest Florida.',
      items: [
        { heading: 'Reporting from here', text: 'Reporters who live in the community and cover the places you live: local government, schools, the coast, the people who make the news.' },
        { heading: 'NPR and the sound of the region', text: 'Morning Edition, All Things Considered and local music on 88.1, plus the podcasts, newsletters and video you find on wuwf.org.' },
        { heading: 'Free for everyone', text: 'Nobody pays to listen. Your gift covers the neighbors who can’t give, and the ones who haven’t yet.' },
      ],
      closingLead: 'Listeners and local businesses pay for nearly half of what WUWF does.',
      closing: 'The University of West Florida provides most of the rest. Your gift is how WUWF stays a station its neighbors own.',
    },
    monthly: {
      show: true,
      eyebrow: 'Why monthly',
      title: 'Give a little, every month.',
      items: [
        { heading: 'Smaller, and it adds up', text: '$10 a month is easy to keep up. Over a year it is a real gift, without a big check.' },
        { heading: 'It lets WUWF plan', text: 'Steady support is how a small station can hire, schedule and commit ahead, not just react.' },
        { heading: 'You stay in control', text: 'Change the amount, pause or stop whenever you like, by phone or from your receipt email.' },
      ],
    },
    levels: {
      show: true,
      eyebrow: 'Find your level',
      title: 'Every level keeps WUWF on the air.',
      body: 'Support starts at $5 a month. From $10, you also get the NPR+ podcast bundle. Giving once? The same levels apply, counted by the year.',
      buttonLabel: 'Give at this level',
      footnote: 'Day Sponsor messages thank and identify, and don’t promote.',
      footnoteLinkLabel: 'Read the credit guidelines',
      footnoteLinkHref: '/sponsor/credit-guidelines',
    },
    more: {
      show: true,
      eyebrow: 'More ways to give',
      title: 'Give in the way that fits your life.',
      items: [
        { title: 'A car, boat or property', text: 'Donate a vehicle or real estate. We handle the sale.', href: '/support/ways?way=vehicles' },
        { title: 'Stock, IRA or donor-advised fund', text: 'Often the most tax-smart way to give more.', href: '/support/ways?way=assets' },
        { title: 'Through work', text: 'Employer matching and workplace giving.', href: '/support/ways?way=work' },
        { title: 'As a gift, or in someone’s name', text: 'Give a membership, or give in honor or memory.', href: '/support/ways?way=gift' },
        { title: 'In your will', text: 'A bequest or beneficiary designation. Any size matters.', href: '/support/legacy' },
        { title: 'To a reporting fellowship', text: 'Fund a year of coverage on an issue the region needs.', href: '/support#fellowships' },
      ],
    },
    after: {
      show: true,
      eyebrow: 'After you give',
      title: 'You’ll hear from us, and we won’t just ask again.',
      steps: [
        { title: 'Right away', text: 'A thank-you page, and a receipt by email.' },
        { title: 'Within the week', text: 'A short note from the station. It says thank you and nothing else.' },
        { title: 'In the first months', text: 'An invitation to see the station, and a story of what your gift is part of.' },
      ],
      linkLabel: 'See the thank-you page',
      linkHref: '/support/thanks',
    },
    fellowships: {
      show: true,
      eyebrow: 'For larger gifts',
      title: 'Fund a reporting fellowship or series',
      body: 'Underwrite a year of coverage on an issue the region needs. Your support is acknowledged on every story, episode and video the fellowship produces, automatically and consistently.',
      buttonLabel: 'See an example: Coastal Futures',
      buttonHref: '/fellowships/coastal-futures',
      commitments: [
        { heading: 'WUWF decides', text: 'Topics, assignments, editing, publication.' },
        { heading: 'You’re acknowledged', text: 'On every piece, the hub page and on air.' },
        { heading: 'No review', text: 'Funders don’t see work before it’s published.' },
        { heading: 'Reporting back', text: 'Reach and impact reports each quarter.' },
      ],
    },
    businesses: {
      show: true,
      title: 'Giving for a business or organization?',
      text: 'Businesses support WUWF as sponsors. A sponsor credit is support, not an ad, and it is how listeners know who helps keep public radio local.',
      buttonLabel: 'Sponsor WUWF',
      buttonHref: '/sponsor',
    },
    faq: {
      show: true,
      title: 'Questions',
      items: [
        { question: 'Is my gift tax-deductible?', answer: 'Yes, as allowed by law. WUWF Public Media is a service of the University of West Florida. You’ll get a receipt by email. Ask your tax adviser how it applies to you.' },
        { question: 'Can I change or stop a monthly gift?', answer: 'Anytime. Call WUWF Member Services at 850 473-7433 or use the link in your receipt email. The change takes effect with your next gift.' },
        { question: 'Can I direct my gift to the newsroom or a show?', answer: 'Yes. The form asks where you’d like your gift to go: wherever it’s needed most, local news, RadioLive and music, or Barefoot Mary.' },
        {
          question: 'Who receives my gift?',
          answer:
            'WUWF Public Media is a department of the University of West Florida. Gifts are accepted by the University of West Florida Foundation, Inc., a not-for-profit corporation with tax-exempt status under section 501(c)(3) of the Internal Revenue Code, for the benefit of WUWF.',
        },
        { question: 'Who runs WUWF?', answer: 'WUWF Public Media is a service of the University of West Florida, on the air since 1981.' },
      ],
    },
  },

  ways: {
    hero: { eyebrow: 'Other ways to give', title: 'Give in the way that fits your life.', body: 'A monthly gift is the simplest way to support WUWF. Pick the one that fits what you have to give.' },
    groups: [
      { key: 'vehicles', label: 'Vehicle or boat', best: 'You have one to part with.', effort: 'One phone call' },
      { key: 'assets', label: 'Stock, IRA or fund', best: 'Larger gifts and tax planning.', effort: 'Ask your broker or custodian' },
      { key: 'work', label: 'Through work', best: 'Your employer matches, or you work at UWF.', effort: 'A few minutes' },
      { key: 'gift', label: 'In someone’s name', best: 'A gift or a memorial.', effort: 'On the Give form' },
      { key: 'will', label: 'In your will', best: 'A lasting gift, nothing today.', effort: 'A beneficiary form' },
    ],
    panels: [
      {
        group: 'vehicles',
        slug: 'vehicles',
        eyebrow: 'Vehicles',
        title: 'Donate a car, truck, boat or RV.',
        lead: 'Turn a vehicle you no longer need into public radio. WUWF’s donation partner tows it, sells it and sends the proceeds to WUWF.',
        buttonLabel: 'Start a vehicle donation',
        buttonHref: 'https://wuwf.careasy.org',
        showDetails: false,
        steps: rows('text', ['Call 888-WUWF-CAR (888-989-3227) any day, or start online.', 'It’s towed at no cost to you.', 'It’s sold, usually at auction. You get a donation receipt, and a tax form after the sale.']),
        notes: rows('text', [
          'We accept cars, trucks, motorcycles, RVs, trailers, campers and boats.',
          'There’s no cost to you: expenses come out of the sale price.',
          'If it sells for more than $500, your deduction is generally the sale price. At $500 or less, it’s generally the lesser of its fair market value or $500.',
          'Talk with your tax adviser about your own situation.',
        ]),
      },
      {
        group: 'assets',
        slug: 'stock',
        tabLabel: 'Stock',
        eyebrow: 'Appreciated stock',
        title: 'Give shares, and skip the capital gains.',
        lead: 'Shares you’ve held more than a year can generally go straight to WUWF, so you avoid capital gains tax on the growth.',
        buttonLabel: 'Tell us about your gift',
        buttonHref: '/support/ways#contact',
        showDetails: true,
        steps: rows('text', ['Ask your broker to transfer the shares using the details below.', 'Tell us your name and the gift, so it’s thanked and credited to you.', 'We send your receipt.']),
        notes: rows('text', ['Check with your tax adviser first. Rules differ with your situation.', 'Tell us before the transfer so we can put the gift where you intend.']),
      },
      {
        group: 'assets',
        slug: 'ira',
        tabLabel: 'IRA gift',
        eyebrow: 'IRA charitable gift',
        title: 'Give from your IRA, tax-free.',
        lead: 'If you’re 70½ or older, you can give up to $100,000 a year from your IRA directly to WUWF. It isn’t taxable income.',
        buttonLabel: 'Tell us about your gift',
        buttonHref: '/support/ways#contact',
        showDetails: true,
        steps: rows('text', ['Ask your IRA custodian for a charitable distribution to WUWF, using the details below.', 'Tell us, so we can thank you.', 'The gift can count toward your required minimum distribution.']),
        notes: rows('text', ['It must be received by December 31. Mail checks by December 20.', 'Spouses who each qualify can each give up to $100,000.', 'Only IRAs qualify. With a 401(k) or pension, check with your plan administrator first.']),
      },
      {
        group: 'assets',
        slug: 'fund',
        tabLabel: 'Donor-advised fund',
        eyebrow: 'Donor-advised fund',
        title: 'Recommend a grant to WUWF.',
        lead: 'If you have a donor-advised fund, recommending a grant to WUWF takes a few minutes.',
        buttonLabel: 'Tell us about your gift',
        buttonHref: '/support/ways#contact',
        showDetails: true,
        steps: rows('text', ['Open your fund’s grant form.', 'Enter the recipient name, address and tax ID shown below.', 'Tell us, so the grant is credited to you and put where you intend.']),
        notes: rows('text', ['Your fund sponsor handles the tax receipt.', 'Check with your adviser about timing.']),
      },
      {
        group: 'work',
        slug: 'work',
        eyebrow: 'Through work',
        title: 'Your workplace may give for you.',
        lead: 'Many employers match gifts to public radio, and University of West Florida employees can give straight from their paycheck.',
        buttonLabel: 'Give now',
        buttonHref: '/support#give',
        showDetails: false,
        steps: rows('text', ['Ask HR whether your employer matches gifts.', 'On the Give form, enter your employer’s name. UWF employees can choose payroll deduction instead of a card.', 'Complete your employer’s match form. Call us if you’d like help.']),
        notes: rows('text', ['A match can double your gift at no cost to you.', 'Payroll deduction repeats each pay period until you change it.', 'Giving through work is tax-deductible as allowed by law.']),
      },
      {
        group: 'gift',
        slug: 'gift',
        eyebrow: 'Gifts and memorials',
        title: 'Give in someone’s name.',
        lead: 'A gift membership brings public radio to someone you care about. A memorial gift remembers someone who loved it.',
        buttonLabel: 'Give in someone’s name',
        buttonHref: '/support#give',
        showDetails: false,
        steps: rows('text', ['On the Give form, choose “Giving for someone else?” and pick gift membership, in honor of, or in memory of.', 'Add their name and, if you like, a note and an address for us to send a card.', 'We send them a card with your note. The receipt comes to you.']),
        notes: rows('text', ['The amount is never shown to the person you’re honoring.', 'Monthly and one-time gifts both work.']),
      },
      {
        group: 'will',
        slug: 'will',
        eyebrow: 'In your will',
        title: 'A gift that costs nothing today.',
        lead: 'Name WUWF in your will, IRA or life insurance. It keeps public radio on the air long after, and you can change it anytime.',
        buttonLabel: 'Leave a legacy',
        buttonHref: '/support/legacy',
        showDetails: false,
        steps: rows('text', ['Ask your plan or insurer for a beneficiary form, or ask your attorney to add a line to your will.', 'Tell us, if you like.', 'Change it whenever life changes.']),
        notes: rows('text', ['No minimum. Gifts of every size matter.', 'Funds from retirement plans usually pass outside probate.']),
      },
    ],
    stepsTitle: 'How it works',
    notesTitle: 'Good to know',
    details: {
      title: 'Details for your broker or fund',
      copyLabel: 'Copy',
      copiedLabel: 'Copied',
      rows: [
        { label: 'Recipient', value: 'WUWF Public Radio – University of West Florida Foundation, Inc.' },
        { label: 'Address', value: '11000 University Parkway, Pensacola, FL 32514' },
        { label: 'Tax ID', value: '59-6166292' },
        { label: 'DTC number', value: '0725' },
        { label: 'Account number', value: '26796723' },
      ],
      note: 'For stock, include your name so the gift is credited to you. The DTC and account numbers are for stock transfers only.',
    },
    contact: {
      title: 'Not sure which is right for you?',
      text: 'Talk with WUWF Member Services at 850 473-7433 or lolly@wuwf.org, or write to 11000 University Parkway, Building 88, Pensacola, FL 32514. There’s no pressure and no form to start.',
      callLabel: 'Call {phone}',
      emailLabel: 'Email us',
    },
  },

  legacy: {
    hero: {
      eyebrow: 'Leave a legacy',
      title: 'Keep WUWF here for the next generation.',
      body: 'A gift in your will or retirement account costs you nothing today, and it keeps public radio on the air in Northwest Florida long after. A gift of any size matters.',
    },
    contactCard: {
      title: 'Talk with someone. There’s no pressure.',
      text: 'WUWF Member Services answers questions about planned gifts, in confidence. You don’t have to decide anything to call.',
      note: 'Ask for our Estate and Gift Planning Guide.',
      callLabel: 'Call {phone}',
      emailLabel: 'Email',
    },
    routes: {
      show: true,
      eyebrow: 'Three simple ways',
      title: 'Pick the one that’s easiest for you.',
      items: [
        { tag: 'Easiest', title: 'IRA, 401(k) or life insurance', text: 'Ask your plan administrator or insurer for a beneficiary form and name WUWF. No attorney needed, funds usually pass outside probate, and you can change it anytime.' },
        { tag: 'Most common', title: 'A bequest in your will', text: 'Name WUWF for a set amount, a percentage, or what’s left. Your attorney adds a single paragraph. You can revise it whenever life changes.' },
        { tag: 'For larger estates', title: 'Stock, property or other assets', text: 'Appreciated stock, real estate or other gifts can pass to WUWF. We’ll work with you and your adviser so it fits your plans. A gift of appreciated stock can also avoid capital gains tax.' },
      ],
    },
    sample: {
      show: true,
      eyebrow: 'For you and your adviser',
      title: 'Sample language',
      body: 'Your attorney or plan administrator will want WUWF’s legal details. Share this with them.',
      quote: '“I give [a dollar amount / a percentage of my estate / the residue of my estate] to the University of West Florida Foundation, Inc., 11000 University Parkway, Pensacola, Florida 32514, tax ID 59-6166292, for the benefit of WUWF Public Radio.”',
      quoteNote: 'You may also direct a gift to a purpose, such as the newsroom or a show. Ask us how.',
    },
    steps: {
      show: true,
      eyebrow: 'How it works',
      title: 'Four steps, none of them hard.',
      items: [
        { title: 'Think it over', text: 'There’s no deadline. Many people start by naming WUWF as a beneficiary.' },
        { title: 'Talk with your adviser', text: 'An attorney, financial planner or your plan administrator makes it official.' },
        { title: 'Tell us, if you like', text: 'You don’t have to. But if we know, we can thank you now and honor your wishes later.' },
        { title: 'Change it anytime', text: 'A legacy gift isn’t a contract. Life changes and so can your plan.' },
      ],
    },
    recognition: { show: true, eyebrow: 'Recognition, if you want it', text: 'If you let us know, we can thank you now and honor your gift in the way you choose. Anonymous is always fine.' },
    faq: {
      show: true,
      title: 'Questions',
      items: [
        { question: 'Do I have to be a member?', answer: 'No. Anyone who values WUWF can leave a gift.' },
        { question: 'Does it cost me anything now?', answer: 'No. A gift in your will or beneficiary designation leaves everything in your hands during your life.' },
        { question: 'Is there a minimum?', answer: 'No. Gifts of every size matter.' },
        { question: 'Can I change my mind?', answer: 'Yes, anytime. Just update your will or beneficiary form.' },
        { question: 'Do I have to tell WUWF?', answer: 'No. But please do: it lets us thank you and make sure your wishes are carried out.' },
        { question: 'Do I need an attorney?', answer: 'Not for a beneficiary form. For a will, yes, or use an online will tool. The University of West Florida offers a free one through its planned giving page.' },
        { question: 'Can I choose where it goes?', answer: 'Yes. Give it to WUWF generally, or direct it to the newsroom, a show or a fellowship. Unrestricted gifts give WUWF the most room to meet future needs.' },
      ],
    },
  },

  thanks: {
    eyebrow: 'Your gift is in',
    title: 'Thank you. You’re part of WUWF now.',
    titleNamed: 'Thank you, {name}. You’re part of WUWF now.',
    body: 'Your gift is how local news, NPR and music stay on 88.1 and wuwf.org, free for everyone in Northwest Florida. A receipt is on its way to your email address.',
    bodyMonthly: 'Your monthly gift of {amount} is how local news, NPR and music stay on 88.1 and wuwf.org, free for everyone in Northwest Florida. A receipt is on its way to your email address.',
    bodyOnce: 'Your gift of {amount} is how local news, NPR and music stay on 88.1 and wuwf.org, free for everyone in Northwest Florida. A receipt is on its way to your email address.',
    primaryLabel: 'Listen live',
    primaryHref: '/schedule',
    secondaryLabel: 'Read the latest news',
    secondaryHref: '/',
    nextTitle: 'What happens next',
    next: [
      { lead: 'Today.', text: 'Your receipt, by email.' },
      { lead: 'This week.', text: 'A note from the station. It just says thank you.' },
      { lead: 'Soon.', text: 'An invitation to see the station.' },
    ],
    promptTitle: 'Know someone who’d like WUWF?',
    promptLabel: 'Give them a gift membership',
    promptHref: '/support#give',
    while: {
      show: true,
      eyebrow: 'While you’re here',
      title: 'Make the most of your membership.',
      items: [
        { title: 'Add the NPR+ podcast bundle', text: 'Sponsor-free listening and bonus episodes, for gifts of $10 a month or more.', href: '/podcasts' },
        { title: 'Listen live on 88.1', text: 'Stream WUWF anywhere, or ask your smart speaker.', href: '/schedule' },
        { title: 'Read the latest local news', text: 'The reporting your gift keeps going.', href: '/' },
        { title: 'Give in someone’s name', text: 'A gift membership, in honor or in memory.', href: '/support/ways?way=gift' },
      ],
    },
    helpLine: 'Questions about your gift? Call WUWF Member Services at {phone}.',
  },
}

/**
 * The starting wording as the `giving_form_addresses` migration left it in the old global (the three donation-form addresses, the monthly-gift
 * question's link and the vehicles panel's real-estate button, all as Grove's own giving pages link them, read 2026-11-18). The giving pages were
 * written from this; since phase 7 dropped the global (2026-12-08) it is computed here instead of read back.
 */
const SUSTAINING_FORM = 'https://donate.nprstations.org/wuwf/wuwf-secure-pledge-form-sustaining'
const ONE_TIME_FORM = 'https://donate.nprstations.org/wuwf/wuwf-secure-pledge-form-one-time'
const SUSTAINER_UPDATE_FORM = 'https://donate.nprstations.org/wuwf/sustainer-update-form'
const REAL_ESTATE_PAGE = 'https://wuwf.careasy.org/real-estate-donation'

export function givingStarterAsMigrated(): typeof GIVING_STARTER {
  const page = GIVING_STARTER
  const faq = (page.give?.faq?.items ?? []).map((item) =>
    item.question === 'Can I change or stop a monthly gift?' && !item.linkHref ? { ...item, linkLabel: 'Update your monthly gift', linkHref: SUSTAINER_UPDATE_FORM } : item,
  )
  const panels = (page.ways?.panels ?? []).map((panel) =>
    panel.slug === 'vehicles' && !panel.secondaryHref ? { ...panel, secondaryLabel: 'Donate real estate', secondaryHref: REAL_ESTATE_PAGE } : panel,
  )
  return {
    ...page,
    donationForm: { ...page.donationForm, monthlyAddress: page.donationForm?.monthlyAddress || SUSTAINING_FORM, onceAddress: page.donationForm?.onceAddress || ONE_TIME_FORM },
    give: { ...page.give, faq: { ...page.give?.faq, items: faq } },
    ways: { ...page.ways, panels },
  }
}
