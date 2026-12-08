// The starting values of the Giving settings global, written by the `settings_starters` migration to a database whose settings are empty (a new
// station, production at launch). They are what the earlier migrations put there when the values still came from the old page global, which
// phase 7 of PAGE-BLOCKS.md dropped (2026-12-08). After that the admin owns them; nothing reads this file at runtime. Edit values in the admin.
import type { GivingSetting } from '@/payload-types'

export const GIVING_SETTINGS_STARTER: Partial<Omit<GivingSetting, 'id' | 'updatedAt' | 'createdAt'>> = {
  "phone": "850 473-7433",
  "email": "lolly@wuwf.org",
  "mailingAddress": "11000 University Parkway, Building 88, Pensacola, FL 32514",
  "serviceLine": "WUWF Public Media is a service of the University of West Florida. Gifts are tax-deductible as allowed by law.",
  "donationForm": {
    "monthlyAddress": "https://donate.nprstations.org/wuwf/wuwf-secure-pledge-form-sustaining",
    "onceAddress": "https://donate.nprstations.org/wuwf/wuwf-secure-pledge-form-one-time",
    "prefill": false,
    "notSetUp": "Online giving is being set up. To give today, call {phone}."
  },
  "membersListeningLevel": "a sustaining membership of $10 a month or more",
  "levels": [
    {
      "name": "Member",
      "amount": "$5 a month",
      "minimumMonthly": 5,
      "description": "Support starts at $5 a month and keeps the newsroom, the stations and the shows going.",
      "emphasis": "standard",
      "benefits": [
        {
          "text": "A thank-you and a tax receipt"
        },
        {
          "text": "Supports the newsroom, the stations and the shows"
        }
      ],
      "giftBenefits": [
        {
          "text": "A thank-you and a tax receipt"
        },
        {
          "text": "Supports the newsroom, the stations and the shows"
        }
      ]
    },
    {
      "name": "Sustaining Member",
      "amount": "$10 a month or more",
      "minimumMonthly": 10,
      "description": "From $10 a month you get the NPR+ Podcast Bundle, and members-only episodes of WUWF originals in your own private feed.",
      "emphasis": "featured",
      "benefits": [
        {
          "text": "NPR+ Podcast Bundle: sponsor-free listening and bonus episodes"
        },
        {
          "text": "Renews automatically; change it anytime"
        }
      ],
      "giftBenefits": [
        {
          "text": "A thank-you and a tax receipt"
        },
        {
          "text": "NPR+ Podcast Bundle: sponsor-free listening"
        }
      ]
    },
    {
      "name": "Day Sponsor",
      "amount": "$15 a month or more",
      "minimumMonthly": 15,
      "description": "Everything in Sustaining, plus short personal messages on 88.1 on days you choose.",
      "emphasis": "standard",
      "benefits": [
        {
          "text": "Everything in Sustaining"
        },
        {
          "text": "A short personal message on 88.1 on a day you choose: one at $15 or $20 a month, two at $30, three at $50"
        }
      ],
      "giftBenefits": [
        {
          "text": "A thank-you and a tax receipt"
        },
        {
          "text": "NPR+ Podcast Bundle: sponsor-free listening"
        },
        {
          "text": "{messages} on 88.1, on days you choose"
        }
      ]
    },
    {
      "name": "Crystal Circle",
      "amount": "$100 a month or more",
      "minimumMonthly": 100,
      "description": "Everything above, with station communications, invitations and recognition for leadership giving.",
      "emphasis": "leadership",
      "benefits": [
        {
          "text": "Everything above, with four messages a year"
        },
        {
          "text": "Station communications, invitations and recognition for leadership giving"
        }
      ],
      "giftBenefits": [
        {
          "text": "A thank-you and a tax receipt"
        },
        {
          "text": "NPR+ Podcast Bundle: sponsor-free listening"
        },
        {
          "text": "{messages} on 88.1, on days you choose"
        },
        {
          "text": "Crystal Circle: station communications, invitations and recognition"
        }
      ]
    }
  ],
  "messageTiers": [
    {
      "yearly": 180,
      "count": 1
    },
    {
      "yearly": 360,
      "count": 2
    },
    {
      "yearly": 600,
      "count": 3
    },
    {
      "yearly": 1200,
      "count": 4
    }
  ],
  "monthlyAmounts": [
    {
      "amount": 5
    },
    {
      "amount": 10
    },
    {
      "amount": 15
    },
    {
      "amount": 20
    },
    {
      "amount": 30
    },
    {
      "amount": 50
    },
    {
      "amount": 100
    }
  ],
  "onceAmounts": [
    {
      "amount": 60
    },
    {
      "amount": 120
    },
    {
      "amount": 180
    },
    {
      "amount": 360
    },
    {
      "amount": 600
    },
    {
      "amount": 1200
    }
  ],
  "monthlyDefault": 10,
  "onceDefault": 120,
  "giftDetails": [
    {
      "label": "Recipient",
      "value": "WUWF Public Radio – University of West Florida Foundation, Inc."
    },
    {
      "label": "Address",
      "value": "11000 University Parkway, Pensacola, FL 32514"
    },
    {
      "label": "Tax ID",
      "value": "59-6166292"
    },
    {
      "label": "DTC number",
      "value": "0725"
    },
    {
      "label": "Account number",
      "value": "26796723"
    }
  ]
}
