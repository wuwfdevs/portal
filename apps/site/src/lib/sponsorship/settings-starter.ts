// The starting values of the Sponsorship settings global, written by the `settings_starters` migration to a database whose settings are empty (a new
// station, production at launch). They are what the earlier migrations put there when the values still came from the old page global, which
// phase 7 of PAGE-BLOCKS.md dropped (2026-12-08). After that the admin owns them; nothing reads this file at runtime. Edit values in the admin.
import type { SponsorshipSetting } from '@/payload-types'

export const SPONSORSHIP_SETTINGS_STARTER: Partial<Omit<SponsorshipSetting, 'id' | 'updatedAt' | 'createdAt'>> = {
  "phone": "850 473-7453",
  "address": "11000 University Parkway, Building 88, Pensacola, FL 32514",
  "serviceLine": "WUWF Public Media is a service of the University of West Florida.",
  "inquiryNotice": "WUWF uses what you send only to answer your inquiry. Corporate support reads it and replies; the site keeps no copy.",
  "notSetUpMessage": "Online requests are not set up yet, so nothing was sent. Please call corporate support at 850 473-7453.",
  "failedMessage": "Something went wrong on our side and your request was not sent. Please try again in a few minutes, or call corporate support at 850 473-7453.",
  "interests": [
    {
      "label": "On-air credits"
    },
    {
      "label": "The Carpool Plan"
    },
    {
      "label": "A new-sponsor package"
    },
    {
      "label": "The Sharing Spirit"
    },
    {
      "label": "Website, app or e-newsletter"
    },
    {
      "label": "RadioLive or the Book Club"
    },
    {
      "label": "Not sure yet"
    }
  ],
  "budgets": [
    {
      "label": "Not sure yet"
    },
    {
      "label": "Under $1,000"
    },
    {
      "label": "$1,000–$2,500"
    },
    {
      "label": "$2,500–$5,000"
    },
    {
      "label": "$5,000 and up"
    }
  ],
  "dayparts": [
    {
      "label": "Morning Drive",
      "when": "Mon–Fri, 6–9 a.m.",
      "open": 55,
      "m3": 50,
      "m6": 46,
      "y1": 44
    },
    {
      "label": "Afternoon Drive",
      "when": "Mon–Fri, 3–7 p.m.",
      "open": 55,
      "m3": 50,
      "m6": 46,
      "y1": 44
    },
    {
      "label": "Midday",
      "when": "Mon–Fri, 9 a.m.–3 p.m.",
      "open": 40,
      "m3": 36,
      "m6": 34,
      "y1": 30
    },
    {
      "label": "Weekend morning",
      "when": "Sat–Sun, 6–10 a.m.",
      "open": 38,
      "m3": 34,
      "m6": 32,
      "y1": 28
    },
    {
      "label": "Weekend midday",
      "when": "Sat–Sun, 10 a.m.–4 p.m.",
      "open": 33,
      "m3": 29,
      "m6": 28,
      "y1": 26
    },
    {
      "label": "Weekend afternoon",
      "when": "Sat–Sun, 4–7 p.m.",
      "open": 33,
      "m3": 29,
      "m6": 28,
      "y1": 26
    },
    {
      "label": "Total Program Rotation",
      "when": "Rotates through day and evening programming",
      "open": 30,
      "m3": 27,
      "m6": 25.5,
      "y1": 23
    }
  ],
  "creditCounts": [
    {
      "count": 13
    },
    {
      "count": 26
    },
    {
      "count": 52
    },
    {
      "count": 104
    }
  ],
  "prepayPercent": 5,
  "nonprofitPercent": 20,
  "carpool": {
    "sixMonths": 715,
    "oneYear": 1430
  },
  "packages": {
    "openDriveRate": 55,
    "newDriveRate": 41.25,
    "items": [
      {
        "name": "Drive All the Time",
        "description": "52 credits in the morning and afternoon news hours, 6–9 a.m. or 3–7 p.m.",
        "price": 2145,
        "value": 2860
      },
      {
        "name": "Drive Time Plan Plus",
        "description": "26 drive-time credits, plus 26 Total Program Rotation credits that air any time from 6 a.m. to 7 p.m.",
        "price": 1566.5,
        "value": 2210
      },
      {
        "name": "All Day Plan",
        "description": "13 morning drive credits (6–9 a.m.), one program sponsored for 13 weeks, and 13 afternoon drive credits (3–7 p.m.).",
        "price": 1462.5,
        "value": 1950
      },
      {
        "name": "Total Audience Plan",
        "description": "Our easiest first step: 26 credits between 6 a.m. and 7 p.m., on the days you choose.",
        "price": 500,
        "value": 780
      }
    ]
  },
  "programs": [
    {
      "name": "RadioLive",
      "kind": "live-series",
      "status": "open",
      "description": "Every month, WUWF puts live musicians on stage. Each show is recorded, then broadcast as RadioLive Encore and shared on video. A partnership puts your business alongside live music, in front of people who came out to be there.",
      "levels": [
        {
          "name": "Presenting partner",
          "description": "The series, across the season."
        },
        {
          "name": "Show partner",
          "description": "A single performance."
        }
      ]
    },
    {
      "name": "The WUWF Book Club",
      "kind": "community-program",
      "status": "open",
      "description": "A free reading community for people who love books and public radio. Members vote on what to read, talk it over online and meet in person at author salons. A partnership puts your business alongside readers who show up, online and in person.",
      "levels": [
        {
          "name": "Book Club partner",
          "description": "The program, across the year."
        }
      ]
    }
  ]
}
