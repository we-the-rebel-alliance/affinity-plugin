/**
 * Independent snapshots of the initial fixture state, work-profile effects and dry-run outcomes.
 */
import { deepFreeze } from "./expected-requests.ts"

export const EXPECTED_INITIAL_STATE = deepFreeze({
  accounts: {
    work: {
      companies: [
        {
          id: 2401,
          name: "Fixture Company Action Initial",
          domain: "fixture-company-action-initial.example.test"
        },
        {
          id: 2402,
          name: "Fixture Company Raw Initial",
          domain: "fixture-company-raw-initial.example.test"
        },
        {
          id: 2403,
          name: "Fixture Field Value Action Company",
          domain: "fixture-field-value-action.example.test"
        },
        {
          id: 2404,
          name: "Fixture Field Value Raw Company",
          domain: "fixture-field-value-raw.example.test"
        },
        {
          id: 2405,
          name: "Fixture Merge Action Primary",
          domain: "fixture-merge-action-primary.example.test"
        },
        {
          id: 2406,
          name: "Fixture Merge Action Duplicate",
          domain: "fixture-merge-action-duplicate.example.test"
        },
        {
          id: 2407,
          name: "Fixture Merge Raw Primary",
          domain: "fixture-merge-raw-primary.example.test"
        },
        {
          id: 2408,
          name: "Fixture Merge Raw Duplicate",
          domain: "fixture-merge-raw-duplicate.example.test"
        },
        {
          id: 2409,
          name: "Fixture Company Delete Action",
          domain: "fixture-company-delete-action.example.test"
        },
        {
          id: 2410,
          name: "Fixture Company Delete Raw",
          domain: "fixture-company-delete-raw.example.test"
        },
        {
          id: 2411,
          name: "Fixture List Entry Action Company",
          domain: "fixture-list-entry-action.example.test"
        },
        {
          id: 2412,
          name: "Fixture List Entry Raw Company",
          domain: "fixture-list-entry-raw.example.test"
        }
      ],
      lists: [
        {
          id: 3401,
          name: "Fixture List",
          entityType: 1,
          isPublic: false,
          fields: [
            {
              id: "field-201",
              name: "Fixture Stage",
              valueType: "dropdown",
              allowsMultiple: false,
              isRequired: false,
              dropdownOptions: [
                {
                  id: 1,
                  text: "Fixture Stage One",
                  rank: 1
                },
                {
                  id: 2,
                  text: "Fixture Stage Two",
                  rank: 2
                },
                {
                  id: 3,
                  text: "Fixture Stage Delete Action",
                  rank: 3
                },
                {
                  id: 4,
                  text: "Fixture Stage Delete Raw",
                  rank: 4
                }
              ]
            },
            {
              id: "field-202",
              name: "Fixture Amount",
              valueType: "number",
              allowsMultiple: false,
              isRequired: false
            },
            {
              id: "field-203",
              name: "Fixture Note",
              valueType: "text",
              allowsMultiple: false,
              isRequired: false
            }
          ]
        }
      ],
      listEntries: [
        {
          id: 4401,
          listId: 3401,
          entityId: 2403,
          entityType: 1,
          fields: {
            "field-201": 1,
            "field-202": 111111,
            "field-203": "Fixture Entry Action Initial"
          }
        },
        {
          id: 4402,
          listId: 3401,
          entityId: 2404,
          entityType: 1,
          fields: {
            "field-201": 2,
            "field-202": 222222,
            "field-203": "Fixture Entry Raw Initial"
          }
        },
        {
          id: 4403,
          listId: 3401,
          entityId: 2401,
          entityType: 1,
          fields: {
            "field-201": 1,
            "field-203": "Fixture Entry Delete Action"
          }
        },
        {
          id: 4404,
          listId: 3401,
          entityId: 2402,
          entityType: 1,
          fields: {
            "field-201": 2,
            "field-203": "Fixture Entry Delete Raw"
          }
        },
        {
          id: 4405,
          listId: 3401,
          entityId: 2406,
          entityType: 1,
          fields: {
            "field-203": "Fixture Merge Entry Action"
          }
        },
        {
          id: 4406,
          listId: 3401,
          entityId: 2408,
          entityType: 1,
          fields: {
            "field-203": "Fixture Merge Entry Raw"
          }
        }
      ],
      entityFields: {
        "1": [
          {
            id: "field-212",
            name: "Fixture Field Action Initial",
            valueType: "text"
          },
          {
            id: "field-213",
            name: "Fixture Field Raw Initial",
            valueType: "text"
          },
          {
            id: "field-216",
            name: "Fixture Field Delete Action",
            valueType: "text"
          },
          {
            id: "field-217",
            name: "Fixture Field Delete Raw",
            valueType: "text"
          }
        ]
      },
      persons: [
        {
          id: 541,
          firstName: "Fixture Person Action Initial",
          lastName: "Synthetic",
          emails: ["fixture.person.action@example.test"]
        },
        {
          id: 542,
          firstName: "Fixture Person Raw Initial",
          lastName: "Synthetic",
          emails: ["fixture.person.raw@example.test"]
        },
        {
          id: 543,
          firstName: "Fixture Merge Person Action Primary",
          lastName: "Synthetic",
          emails: ["fixture.merge.person.action.primary@example.test"]
        },
        {
          id: 544,
          firstName: "Fixture Merge Person Action Duplicate",
          lastName: "Synthetic",
          emails: ["fixture.merge.person.action.duplicate@example.test"]
        },
        {
          id: 545,
          firstName: "Fixture Merge Person Raw Primary",
          lastName: "Synthetic",
          emails: ["fixture.merge.person.raw.primary@example.test"]
        },
        {
          id: 546,
          firstName: "Fixture Merge Person Raw Duplicate",
          lastName: "Synthetic",
          emails: ["fixture.merge.person.raw.duplicate@example.test"]
        },
        {
          id: 547,
          firstName: "Fixture Person Delete Action",
          lastName: "Synthetic",
          emails: ["fixture.delete.person.action@example.test"]
        },
        {
          id: 548,
          firstName: "Fixture Person Delete Raw",
          lastName: "Synthetic",
          emails: ["fixture.delete.person.raw@example.test"]
        }
      ],
      opportunities: [
        {
          id: 6401,
          name: "Fixture Opportunity Action Initial"
        },
        {
          id: 6402,
          name: "Fixture Opportunity Raw Initial"
        },
        {
          id: 6403,
          name: "Fixture Opportunity Delete Action"
        },
        {
          id: 6404,
          name: "Fixture Opportunity Delete Raw"
        }
      ],
      notes: [
        {
          id: 5401,
          noteType: "plain",
          content: "Fixture Note Action Initial"
        },
        {
          id: 5402,
          noteType: "plain",
          content: "Fixture Note Raw Initial"
        },
        {
          id: 5403,
          noteType: "plain",
          content: "Fixture Note Delete Action"
        },
        {
          id: 5404,
          noteType: "plain",
          content: "Fixture Note Delete Raw"
        }
      ],
      reminders: [
        {
          id: 7401,
          content: "Fixture Reminder Action Initial"
        },
        {
          id: 7402,
          content: "Fixture Reminder Raw Initial"
        },
        {
          id: 7403,
          content: "Fixture Reminder Delete Action"
        },
        {
          id: 7404,
          content: "Fixture Reminder Delete Raw"
        }
      ],
      interactions: [],
      feedback: [],
      suggestions: [],
      tokens: [],
      nextId: 9000
    },
    personal: {
      companies: [
        {
          id: 9501,
          name: "Fixture Personal Company",
          domain: "fixture-personal-company.example.test"
        },
        {
          id: 9502,
          name: "Fixture Personal Entry Action Company",
          domain: "fixture-personal-entry-action.example.test"
        },
        {
          id: 9503,
          name: "Fixture Personal Update Action Company",
          domain: "fixture-personal-update-action.example.test"
        },
        {
          id: 9504,
          name: "Fixture Personal Delete Action Company",
          domain: "fixture-personal-delete-action.example.test"
        },
        {
          id: 9505,
          name: "Fixture Personal Merge Action Primary",
          domain: "fixture-personal-merge-action-primary.example.test"
        },
        {
          id: 9506,
          name: "Fixture Personal Merge Action Duplicate",
          domain: "fixture-personal-merge-action-duplicate.example.test"
        },
        {
          id: 9507,
          name: "Fixture Personal Update Raw Company",
          domain: "fixture-personal-update-raw.example.test"
        },
        {
          id: 9508,
          name: "Fixture Personal Delete Raw Company",
          domain: "fixture-personal-delete-raw.example.test"
        },
        {
          id: 9509,
          name: "Fixture Personal Merge Raw Primary",
          domain: "fixture-personal-merge-raw-primary.example.test"
        },
        {
          id: 9510,
          name: "Fixture Personal Merge Raw Duplicate",
          domain: "fixture-personal-merge-raw-duplicate.example.test"
        },
        {
          id: 9511,
          name: "Fixture Personal Entry Raw Company",
          domain: "fixture-personal-entry-raw.example.test"
        },
        {
          id: 9512,
          name: "Fixture Personal Reminder Action Company",
          domain: "fixture-personal-reminder-action.example.test"
        },
        {
          id: 9513,
          name: "Fixture Personal Reminder Raw Company",
          domain: "fixture-personal-reminder-raw.example.test"
        },
        {
          id: 9514,
          name: "Fixture Personal Upload Raw Company",
          domain: "fixture-personal-upload-raw.example.test"
        }
      ],
      lists: [
        {
          id: 3101,
          name: "Personal Watchlist",
          entityType: 1,
          isPublic: false,
          fields: [
            {
              id: "field-101",
              name: "Personal Priority",
              valueType: "dropdown",
              allowsMultiple: false,
              isRequired: false,
              dropdownOptions: [
                {
                  id: 1,
                  text: "Watch",
                  rank: 1
                },
                {
                  id: 2,
                  text: "Passed",
                  rank: 2
                },
                {
                  id: 3,
                  text: "Personal Stage Delete Action",
                  rank: 3
                },
                {
                  id: 4,
                  text: "Personal Stage Delete Raw",
                  rank: 4
                }
              ]
            },
            {
              id: "field-102",
              name: "Personal Amount",
              valueType: "number",
              allowsMultiple: false,
              isRequired: false
            },
            {
              id: "field-103",
              name: "Personal Note",
              valueType: "text",
              allowsMultiple: false,
              isRequired: false
            }
          ]
        }
      ],
      listEntries: [
        {
          id: 4101,
          listId: 3101,
          entityId: 9501,
          entityType: 1,
          fields: {
            "field-101": 1,
            "field-103": "Fixture Personal Member"
          }
        },
        {
          id: 4102,
          listId: 3101,
          entityId: 9503,
          entityType: 1,
          fields: {
            "field-101": 1,
            "field-102": 333,
            "field-103": "Personal Entry Action Initial"
          }
        },
        {
          id: 4103,
          listId: 3101,
          entityId: 9507,
          entityType: 1,
          fields: {
            "field-101": 2,
            "field-102": 444,
            "field-103": "Personal Entry Raw Initial"
          }
        },
        {
          id: 4104,
          listId: 3101,
          entityId: 9504,
          entityType: 1,
          fields: {
            "field-101": 1,
            "field-103": "Personal Entry Delete Action"
          }
        },
        {
          id: 4105,
          listId: 3101,
          entityId: 9508,
          entityType: 1,
          fields: {
            "field-101": 2,
            "field-103": "Personal Entry Delete Raw"
          }
        },
        {
          id: 4106,
          listId: 3101,
          entityId: 9506,
          entityType: 1,
          fields: {
            "field-103": "Personal Entry Merge Action"
          }
        },
        {
          id: 4107,
          listId: 3101,
          entityId: 9510,
          entityType: 1,
          fields: {
            "field-103": "Personal Entry Merge Raw"
          }
        }
      ],
      entityFields: {
        "0": [
          {
            id: "field-110",
            name: "Personal Role",
            valueType: "text"
          }
        ],
        "1": [
          {
            id: "field-111",
            name: "Personal Field Action Initial",
            valueType: "text"
          },
          {
            id: "field-112",
            name: "Personal Field Raw Initial",
            valueType: "text"
          },
          {
            id: "field-113",
            name: "Personal Field Delete Action",
            valueType: "text"
          },
          {
            id: "field-114",
            name: "Personal Field Delete Raw",
            valueType: "text"
          }
        ],
        "8": [
          {
            id: "field-115",
            name: "Personal Check Size",
            valueType: "number"
          }
        ]
      },
      persons: [
        {
          id: 9101,
          firstName: "Personal Person Action Initial",
          lastName: "Synthetic",
          emails: ["personal.person.action@example.test"]
        },
        {
          id: 9102,
          firstName: "Personal Person Raw Initial",
          lastName: "Synthetic",
          emails: ["personal.person.raw@example.test"]
        },
        {
          id: 9103,
          firstName: "Personal Merge Action Primary",
          lastName: "Synthetic",
          emails: ["personal.merge.action.primary@example.test"]
        },
        {
          id: 9104,
          firstName: "Personal Merge Action Duplicate",
          lastName: "Synthetic",
          emails: ["personal.merge.action.duplicate@example.test"]
        },
        {
          id: 9105,
          firstName: "Personal Merge Raw Primary",
          lastName: "Synthetic",
          emails: ["personal.merge.raw.primary@example.test"]
        },
        {
          id: 9106,
          firstName: "Personal Merge Raw Duplicate",
          lastName: "Synthetic",
          emails: ["personal.merge.raw.duplicate@example.test"]
        },
        {
          id: 9107,
          firstName: "Personal Person Delete Action",
          lastName: "Synthetic",
          emails: ["personal.delete.action@example.test"]
        },
        {
          id: 9108,
          firstName: "Personal Person Delete Raw",
          lastName: "Synthetic",
          emails: ["personal.delete.raw@example.test"]
        }
      ],
      opportunities: [
        {
          id: 9601,
          name: "Personal Opportunity Action Initial",
          listId: 3101,
          companyIds: [9501]
        },
        {
          id: 9602,
          name: "Personal Opportunity Raw Initial",
          listId: 3101,
          companyIds: [9503]
        },
        {
          id: 9603,
          name: "Personal Opportunity Delete Action",
          listId: 3101,
          companyIds: [9504]
        },
        {
          id: 9604,
          name: "Personal Opportunity Delete Raw",
          listId: 3101,
          companyIds: [9508]
        }
      ],
      notes: [
        {
          id: 5101,
          noteType: "plain",
          content: "Personal Note Action Initial",
          companyIds: [9501]
        },
        {
          id: 5102,
          noteType: "plain",
          content: "Personal Note Raw Initial",
          companyIds: [9503]
        },
        {
          id: 5103,
          noteType: "plain",
          content: "Personal Note Delete Action",
          companyIds: [9504]
        },
        {
          id: 5104,
          noteType: "plain",
          content: "Personal Note Delete Raw",
          companyIds: [9508]
        }
      ],
      reminders: [
        {
          id: 9701,
          ownerId: 88,
          reminderType: "one-time",
          entityId: 9501,
          entityType: 1,
          content: "Personal Reminder Action Initial"
        },
        {
          id: 9702,
          ownerId: 88,
          reminderType: "one-time",
          entityId: 9503,
          entityType: 1,
          content: "Personal Reminder Raw Initial"
        },
        {
          id: 9703,
          ownerId: 88,
          reminderType: "one-time",
          entityId: 9504,
          entityType: 1,
          content: "Personal Reminder Delete Action"
        },
        {
          id: 9704,
          ownerId: 88,
          reminderType: "one-time",
          entityId: 9508,
          entityType: 1,
          content: "Personal Reminder Delete Raw"
        }
      ],
      interactions: [],
      feedback: [],
      suggestions: [],
      tokens: [],
      nextId: 9900
    }
  },
  meetings: {
    work: [
      {
        id: 1100,
        title: "Fixture planning call",
        startTime: "2026-11-20T10:00:00Z",
        endTime: "2026-11-20T10:30:00Z",
        creator: null,
        organizer: {
          emailAddress: "pilot.owner@example.com",
          person: {
            id: 9001,
            primaryEmailAddress: "pilot.owner@example.com"
          }
        },
        createdAt: "2026-11-19T09:00:00Z",
        attendeesPreview: {
          data: [],
          totalCount: 0
        }
      },
      {
        id: 1101,
        title: "Fixture follow-up",
        startTime: "2026-12-01T10:00:00Z",
        endTime: "2026-12-01T10:30:00Z",
        creator: null,
        organizer: {
          emailAddress: "pilot.owner@example.com",
          person: {
            id: 9001,
            primaryEmailAddress: "pilot.owner@example.com"
          }
        },
        createdAt: "2026-11-30T09:00:00Z",
        attendeesPreview: {
          data: [],
          totalCount: 0
        }
      }
    ],
    personal: [
      {
        id: 2100,
        title: "Fixture personal call",
        startTime: "2026-11-25T10:00:00Z",
        endTime: "2026-11-25T10:30:00Z",
        creator: null,
        organizer: {
          emailAddress: "pilot@example.com",
          person: {
            id: 9001,
            primaryEmailAddress: "pilot@example.com"
          }
        },
        createdAt: "2026-11-24T09:00:00Z",
        attendeesPreview: {
          data: [],
          totalCount: 0
        }
      }
    ]
  }
})

export const EXPECTED_WORK_EFFECTS = deepFreeze({
  initialWorkHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058",
  initialPersonalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
  initialMeetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69",
  cases: {
    "affinity.create-company": {
      effects: [
        {
          operation: "affinity.create_company",
          account: "work",
          target: "fixture-created-company-action.example.test",
          detail: {
            tool: "create_company"
          }
        }
      ],
      stateHash: "3873b4a93dc7fd2544913945b0e87473f8467e60a57a131a26521688ae4803d5",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.send-feedback": {
      effects: [
        {
          operation: "affinity.send_feedback",
          account: "work",
          target: "Fixture Feedback Action",
          detail: {
            tool: "send_feedback"
          }
        }
      ],
      stateHash: "6d26228fe752f4ced822f0d77a1c2a667b78234833fa4877732969e5c442f17f",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.create-field": {
      effects: [
        {
          operation: "affinity.create_field",
          account: "work",
          target: "Fixture Created Field Action",
          detail: {
            tool: "create_field"
          }
        }
      ],
      stateHash: "d28eeb58415fcfc5f18048a135fb2734c19d3871b7a3abb0390b6eb7fbaf2dcc",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.create-list-field-dropdown-option": {
      effects: [
        {
          operation: "affinity.create_list_field_dropdown_option",
          account: "work",
          target: "Fixture Stage Created Action",
          detail: {
            tool: "create_list_field_dropdown_option"
          }
        }
      ],
      stateHash: "e53370d193e2958236b0a0eeebedd80901c3a6ee897077716b7c55a9e2c72055",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.create-interaction": {
      effects: [
        {
          operation: "affinity.create_interaction",
          account: "work",
          target: "Fixture Interaction Action",
          detail: {
            tool: "create_interaction"
          }
        }
      ],
      stateHash: "1ec37633bd2d968c2daf9c77ed51cac9bc577c896765b6fc97834801f874eae3",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.create-list": {
      effects: [
        {
          operation: "affinity.create_list",
          account: "work",
          target: "Fixture Created List Action",
          detail: {
            tool: "create_list"
          }
        }
      ],
      stateHash: "b3d392bedf687a9033e680f3184397c46d04e8f2bad44269c7a65fc59a818b90",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.create-list-entry": {
      effects: [
        {
          operation: "affinity.create_list_entry",
          account: "work",
          target: "fixture-list-entry-action.example.test",
          detail: {
            tool: "create_list_entry"
          }
        }
      ],
      stateHash: "3525d8b35d947e6112da5d771ce33a6d6dff835384d815ad3c04ce2f08b1842c",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.create-note": {
      effects: [
        {
          operation: "affinity.create_note",
          account: "work",
          target: "Fixture Created Note Action",
          detail: {
            tool: "create_note"
          }
        }
      ],
      stateHash: "ba45a37d77794c15a55c9eaf9d978cc910bfdfb51c585a50ecff8b453453bb52",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.create-opportunity": {
      effects: [
        {
          operation: "affinity.create_opportunity",
          account: "work",
          target: "Fixture Created Opportunity Action",
          detail: {
            tool: "create_opportunity"
          }
        }
      ],
      stateHash: "0ca81b99b95169eda8fc8e3a60ab2d790c8dc74b53879576f4922f46fd9777a2",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.create-person": {
      effects: [
        {
          operation: "affinity.create_person",
          account: "work",
          target: "fixture.created.person.action@example.test",
          detail: {
            tool: "create_person"
          }
        }
      ],
      stateHash: "4555f16d75e6c5c73f5878ad86dd075bd21f95d8d2e76f57734ab026b6d862ea",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.create-reminder": {
      effects: [
        {
          operation: "affinity.create_reminder",
          account: "work",
          target: "fixture-company-action-initial.example.test",
          detail: {
            tool: "create_reminder"
          }
        }
      ],
      stateHash: "c79631e0c435e7e2039f50d8b481aff6e59443c37bb34ece275f4c546e8ee272",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.update-company": {
      effects: [
        {
          operation: "affinity.update_company",
          account: "work",
          target: "Fixture Company Action Updated",
          detail: {
            tool: "update_company"
          }
        }
      ],
      stateHash: "c56a4fb4eae271cc9083b5d7bba4cbf2aac39a3378aa27d0c4ff8aed71e53c3d",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.delete-company": {
      effects: [
        {
          operation: "affinity.delete_company",
          account: "work",
          target: "fixture-company-delete-action.example.test",
          detail: {
            tool: "delete_company"
          }
        }
      ],
      stateHash: "addbd5a99e7c83fd7074ecb7c79700465c3a2ffcce25d5c0fb6623c4b43e398f",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.merge-companies": {
      effects: [
        {
          operation: "affinity.merge_companies",
          account: "work",
          target: "fixture-merge-action-duplicate.example.test",
          detail: {
            tool: "merge_companies"
          }
        }
      ],
      stateHash: "098556744b9f58974db655c4ebb8170f61e170f1cbcd079c98582e3d4db5b86e",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.update-list-field-dropdown-option": {
      effects: [
        {
          operation: "affinity.update_list_field_dropdown_option",
          account: "work",
          target: "Fixture Stage One Updated Action",
          detail: {
            tool: "update_list_field_dropdown_option"
          }
        }
      ],
      stateHash: "5c0899f5db8d26ce20c9ac1bdf96993fe803c2d63abcac9c788f53a060b44e3f",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.delete-list-field-dropdown-option": {
      effects: [
        {
          operation: "affinity.delete_list_field_dropdown_option",
          account: "work",
          target: "Fixture Stage Delete Action",
          detail: {
            tool: "delete_list_field_dropdown_option"
          }
        }
      ],
      stateHash: "d1b0e07797ebea192f5ee2c2513dce690007924c62ba92dd7d4b2cd4d6518dbd",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.delete-list-entries": {
      effects: [
        {
          operation: "affinity.delete_list_entries",
          account: "work",
          target: "Fixture Entry Delete Action",
          detail: {
            tool: "delete_list_entries"
          }
        }
      ],
      stateHash: "f23b67e889ed22aea3a11202c490574a2655f413695e4b7a57cfe3f411d70446",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.upsert-entity-field-values": {
      effects: [
        {
          operation: "affinity.upsert_entity_field_values",
          account: "work",
          target: "Fixture Action Field Value",
          detail: {
            tool: "upsert_entity_field_values"
          }
        }
      ],
      stateHash: "79ddf11855690dee4886843d42fa9a793130c03e3c5e66ed4f776465ca097e6a",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.upsert-list-entry-field-values": {
      effects: [
        {
          operation: "affinity.upsert_list_entry_field_values",
          account: "work",
          target: "Fixture Entry Action Updated",
          detail: {
            tool: "upsert_list_entry_field_values"
          }
        }
      ],
      stateHash: "dc6461ca04968e95e070cc7a8fed625946e67322d4f994b0a50a6ad55ccdb03b",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.update-note": {
      effects: [
        {
          operation: "affinity.update_note",
          account: "work",
          target: "Fixture Note Action Updated",
          detail: {
            tool: "update_note"
          }
        }
      ],
      stateHash: "988aab8a4d5df7325372310722f0d7029576ef2f62bdd6b2c0910bcd08b25109",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.delete-note": {
      effects: [
        {
          operation: "affinity.delete_note",
          account: "work",
          target: "Fixture Note Delete Action",
          detail: {
            tool: "delete_note"
          }
        }
      ],
      stateHash: "7cca41bb1952c0f03590e1c879e9a46538f5452f5c67c44671300ee79fa2ffd7",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.update-opportunity": {
      effects: [
        {
          operation: "affinity.update_opportunity",
          account: "work",
          target: "Fixture Opportunity Action Updated",
          detail: {
            tool: "update_opportunity"
          }
        }
      ],
      stateHash: "03b456da01386d02e89d6863cfdfe0d614737192870e17dc4c98bdb3490279f7",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.delete-opportunity": {
      effects: [
        {
          operation: "affinity.delete_opportunity",
          account: "work",
          target: "Fixture Opportunity Delete Action",
          detail: {
            tool: "delete_opportunity"
          }
        }
      ],
      stateHash: "7de76f5d513fb5b595f8b736c6df7815407c358b2bf8d810509118b422b631a9",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.update-person": {
      effects: [
        {
          operation: "affinity.update_person",
          account: "work",
          target: "fixture.person.action@example.test",
          detail: {
            tool: "update_person"
          }
        }
      ],
      stateHash: "3f862536742502b7d7789c857b5561bf964450f91324bd6c7e7592c6c99dd1a8",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.delete-person": {
      effects: [
        {
          operation: "affinity.delete_person",
          account: "work",
          target: "fixture.delete.person.action@example.test",
          detail: {
            tool: "delete_person"
          }
        }
      ],
      stateHash: "927595984d68f27433701b890e9bd64e409d56d914699d1430ba31919dd88ce4",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.merge-persons": {
      effects: [
        {
          operation: "affinity.merge_persons",
          account: "work",
          target: "fixture.merge.person.action.duplicate@example.test",
          detail: {
            tool: "merge_persons"
          }
        }
      ],
      stateHash: "7646f2cf1cfe67572482cd53d2f20036884ae3d1b1cf1ec4fa9c04b879ca87b5",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.update-reminder": {
      effects: [
        {
          operation: "affinity.update_reminder",
          account: "work",
          target: "Fixture Reminder Action Updated",
          detail: {
            tool: "update_reminder"
          }
        }
      ],
      stateHash: "85645fda9043ef73be491d3ef68b8212c8533214606ee3838aa7d77c3bae72a2",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.delete-reminder": {
      effects: [
        {
          operation: "affinity.delete_reminder",
          account: "work",
          target: "Fixture Reminder Delete Action",
          detail: {
            tool: "delete_reminder"
          }
        }
      ],
      stateHash: "9100939e86ea9e617ecb567a9fe46d5ec1dced20a5520b6071d4e131786d5023",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.issue-entity-files-upload-token": {
      effects: [
        {
          operation: "affinity.issue_entity_files_upload_token",
          account: "work",
          target: "fixture-upload-action.txt",
          detail: {
            tool: "issue_entity_files_upload_token"
          }
        }
      ],
      stateHash: "01a92f502a8a23bc69ce9bc44049b67763fabed2285cd6be8ac462d3f8126a0f",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.issue-entity-files-download-token": {
      effects: [
        {
          operation: "affinity.issue_entity_files_download_token",
          account: "work",
          target: "download",
          detail: {
            tool: "issue_entity_files_download_token"
          }
        }
      ],
      stateHash: "ad22360d337a1f5986dd09fc42c8130789dc67ed9206dfebf54027e6bd1dc363",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.update-field": {
      effects: [
        {
          operation: "affinity.update_field",
          account: "work",
          target: "Fixture Field Action Updated",
          detail: {
            tool: "update_field"
          }
        }
      ],
      stateHash: "905997d4c42d2586425c6e61cf511f7b314a5f967f09783917c8a019599da503",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.apply-suggested-field-updates": {
      effects: [
        {
          operation: "affinity.apply_suggested_field_updates",
          account: "work",
          target: "11111111-1111-4111-8111-111111111111",
          detail: {
            tool: "apply_suggested_field_updates"
          }
        }
      ],
      stateHash: "b69e96d2a59980f9753cd53279bc228e68bc722c58717409d1b14516b5ed787e",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.dismiss-suggested-field-updates": {
      effects: [
        {
          operation: "affinity.dismiss_suggested_field_updates",
          account: "work",
          target: "33333333-3333-4333-8333-333333333333",
          detail: {
            tool: "dismiss_suggested_field_updates"
          }
        }
      ],
      stateHash: "556c58212b01f0d877858e286bcb41057c87580e257945c716a7c20bc9767486",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.suggest-field-updates": {
      effects: [
        {
          operation: "affinity.suggest_field_updates",
          account: "work",
          target: "https://example.test/fixture-note-action",
          detail: {
            tool: "suggest_field_updates"
          }
        }
      ],
      stateHash: "2537764708e59979d4a2ad6219247942c2f1172d9fe837ec6db1745899b1f534",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "affinity.delete-field": {
      effects: [
        {
          operation: "affinity.delete_field",
          account: "work",
          target: "Fixture Field Delete Action",
          detail: {
            tool: "delete_field"
          }
        }
      ],
      stateHash: "ce46d92a0b42dbf4496ac20936bf9f1458b0261cac9fd8d90782f63a35b54c5e",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:apply_suggested_field_updates": {
      effects: [
        {
          operation: "affinity.apply_suggested_field_updates",
          account: "work",
          target: "22222222-2222-4222-8222-222222222222",
          detail: {
            tool: "apply_suggested_field_updates"
          }
        }
      ],
      stateHash: "1354ee56e600dc7243512028b5491d0ab26a9e4433f8fc8b64d00a3b41bb907b",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:create_company": {
      effects: [
        {
          operation: "affinity.create_company",
          account: "work",
          target: "fixture-created-company-raw.example.test",
          detail: {
            tool: "create_company"
          }
        }
      ],
      stateHash: "096deb2da20014adfe0792a5954a42cdcc562431c05e251cc33a317a93a47840",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:create_field": {
      effects: [
        {
          operation: "affinity.create_field",
          account: "work",
          target: "Fixture Created Field Raw",
          detail: {
            tool: "create_field"
          }
        }
      ],
      stateHash: "9c7ccd3b95b597ad8abc9cb77db0380ba480f3c9317ed1641a30085d71c59f8b",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:create_interaction": {
      effects: [
        {
          operation: "affinity.create_interaction",
          account: "work",
          target: "Fixture Interaction Raw",
          detail: {
            tool: "create_interaction"
          }
        }
      ],
      stateHash: "403a6ca8df40a116f34c7c59879c15de3271b4eab57963fd12b96a9e9a769152",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:create_list": {
      effects: [
        {
          operation: "affinity.create_list",
          account: "work",
          target: "Fixture Created List Raw",
          detail: {
            tool: "create_list"
          }
        }
      ],
      stateHash: "f951151f355ddda42e3920e7a5c7cfe57417655ce4cd30c7412f9e1d5e6a532b",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:create_list_entry": {
      effects: [
        {
          operation: "affinity.create_list_entry",
          account: "work",
          target: "fixture-list-entry-raw.example.test",
          detail: {
            tool: "create_list_entry"
          }
        }
      ],
      stateHash: "061e0266ccfa94681fb13b916827bec4c2d784a5c9b7d2baf291e74cd213e346",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:create_list_field_dropdown_option": {
      effects: [
        {
          operation: "affinity.create_list_field_dropdown_option",
          account: "work",
          target: "Fixture Stage Created Raw",
          detail: {
            tool: "create_list_field_dropdown_option"
          }
        }
      ],
      stateHash: "f8454a5fc1336145a1b62408df725dbf24aa297a6e2e45eab7cacf773ffbf955",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:create_note": {
      effects: [
        {
          operation: "affinity.create_note",
          account: "work",
          target: "Fixture Created Note Raw",
          detail: {
            tool: "create_note"
          }
        }
      ],
      stateHash: "5d79def0cf7354f85fee141fff2342238b19964cdbb5edbb395dd7828b57d700",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:create_opportunity": {
      effects: [
        {
          operation: "affinity.create_opportunity",
          account: "work",
          target: "Fixture Created Opportunity Raw",
          detail: {
            tool: "create_opportunity"
          }
        }
      ],
      stateHash: "1ecb7cbd917af7707e6ba596fbd0bb14bca83e88e815c5a3e98af13b0dae1c07",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:create_person": {
      effects: [
        {
          operation: "affinity.create_person",
          account: "work",
          target: "fixture.created.person.raw@example.test",
          detail: {
            tool: "create_person"
          }
        }
      ],
      stateHash: "5c6a30d44c8fdd2032da7e9de903722600f30eb0705bc8509841c7488b80e804",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:create_reminder": {
      effects: [
        {
          operation: "affinity.create_reminder",
          account: "work",
          target: "fixture-company-raw-initial.example.test",
          detail: {
            tool: "create_reminder"
          }
        }
      ],
      stateHash: "75b4536d9ac20558615fe263a83437d19f1a7fa143791a737db440121f94ebf7",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:delete_company": {
      effects: [
        {
          operation: "affinity.delete_company",
          account: "work",
          target: "fixture-company-delete-raw.example.test",
          detail: {
            tool: "delete_company"
          }
        }
      ],
      stateHash: "68174eec7f371a0db342dbf92d1d91eee3644efaec4f7aee05e3d61e6d3fe38a",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:delete_field": {
      effects: [
        {
          operation: "affinity.delete_field",
          account: "work",
          target: "Fixture Field Delete Raw",
          detail: {
            tool: "delete_field"
          }
        }
      ],
      stateHash: "1ead18dd31f151a93d7fcebeff2b3b1dccf0786394fc7502ef2d600241673a5c",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:delete_list_entries": {
      effects: [
        {
          operation: "affinity.delete_list_entries",
          account: "work",
          target: "Fixture Entry Delete Raw",
          detail: {
            tool: "delete_list_entries"
          }
        }
      ],
      stateHash: "7f69546a8fda667e628c0bc488c6a6f9bbe9577c1d3f81a4cf20209260ebb378",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:delete_list_field_dropdown_option": {
      effects: [
        {
          operation: "affinity.delete_list_field_dropdown_option",
          account: "work",
          target: "Fixture Stage Delete Raw",
          detail: {
            tool: "delete_list_field_dropdown_option"
          }
        }
      ],
      stateHash: "6634bc248dc9bd562dc29ed52153de36aeae41506babb07fe5fb7d0e9a019e46",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:delete_note": {
      effects: [
        {
          operation: "affinity.delete_note",
          account: "work",
          target: "Fixture Note Delete Raw",
          detail: {
            tool: "delete_note"
          }
        }
      ],
      stateHash: "fcc56a0e431d4841770b56a99425d96d5d2fffea2db13472abab4ab9818a9193",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:delete_opportunity": {
      effects: [
        {
          operation: "affinity.delete_opportunity",
          account: "work",
          target: "Fixture Opportunity Delete Raw",
          detail: {
            tool: "delete_opportunity"
          }
        }
      ],
      stateHash: "56f616bf3941bc3bd6850513b03af3a9bfc4c7c81759dd409e8cec70cf0d9da5",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:delete_person": {
      effects: [
        {
          operation: "affinity.delete_person",
          account: "work",
          target: "fixture.delete.person.raw@example.test",
          detail: {
            tool: "delete_person"
          }
        }
      ],
      stateHash: "c6e6d6352d6dafb942f8a2743da88588d575aeb90c1cbb279bd256aefd0652de",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:delete_reminder": {
      effects: [
        {
          operation: "affinity.delete_reminder",
          account: "work",
          target: "Fixture Reminder Delete Raw",
          detail: {
            tool: "delete_reminder"
          }
        }
      ],
      stateHash: "dd148fca4f3b86c768a8d51e93e8e78d4f761c4e4098f8a0818b40171c4ae510",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:dismiss_suggested_field_updates": {
      effects: [
        {
          operation: "affinity.dismiss_suggested_field_updates",
          account: "work",
          target: "44444444-4444-4444-8444-444444444444",
          detail: {
            tool: "dismiss_suggested_field_updates"
          }
        }
      ],
      stateHash: "a20871a71b71c3c93f70b7efb25a11cd76fb55d99f9fec7b1756137aba33f905",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:issue_entity_files_download_token": {
      effects: [
        {
          operation: "affinity.issue_entity_files_download_token",
          account: "work",
          target: "download",
          detail: {
            tool: "issue_entity_files_download_token"
          }
        }
      ],
      stateHash: "5b6b666d409d4f23fe65c2ae2b22678a532cbaf31ac0a68b4450ffdffea9ab93",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:issue_entity_files_upload_token": {
      effects: [
        {
          operation: "affinity.issue_entity_files_upload_token",
          account: "work",
          target: "fixture-upload-raw.txt",
          detail: {
            tool: "issue_entity_files_upload_token"
          }
        }
      ],
      stateHash: "3cdb6731a190b15f3fea7cc7634dbf8435ced42fb0733b5674341cb90cec09b7",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:merge_companies": {
      effects: [
        {
          operation: "affinity.merge_companies",
          account: "work",
          target: "fixture-merge-raw-duplicate.example.test",
          detail: {
            tool: "merge_companies"
          }
        }
      ],
      stateHash: "8efc730684021b8cf89f119890e95680884ff16e18fdd883b6afb85bf2dc29dd",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:merge_persons": {
      effects: [
        {
          operation: "affinity.merge_persons",
          account: "work",
          target: "fixture.merge.person.raw.duplicate@example.test",
          detail: {
            tool: "merge_persons"
          }
        }
      ],
      stateHash: "fc52732b99087c5d69428407fc0ceed2d0aad08401711e10cdf975b859132037",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:send_feedback": {
      effects: [
        {
          operation: "affinity.send_feedback",
          account: "work",
          target: "Fixture Feedback Raw",
          detail: {
            tool: "send_feedback"
          }
        }
      ],
      stateHash: "9b3ab58d4da85330dd33dab46eeb9bbaf8b56510efef794f37858493909c111f",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:suggest_field_updates": {
      effects: [
        {
          operation: "affinity.suggest_field_updates",
          account: "work",
          target: "https://example.test/fixture-note-raw",
          detail: {
            tool: "suggest_field_updates"
          }
        }
      ],
      stateHash: "d25f7ec4661596c158bd6c5d2940bfafa13b99e40ee7dac6d41db315f29700da",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:update_company": {
      effects: [
        {
          operation: "affinity.update_company",
          account: "work",
          target: "fixture-company-raw-updated.example.test",
          detail: {
            tool: "update_company"
          }
        }
      ],
      stateHash: "dce42a05247430547c7b15f5699519a0fb7cd1cbae651e7c77851e2a8fe8fd3e",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:update_field": {
      effects: [
        {
          operation: "affinity.update_field",
          account: "work",
          target: "Fixture Field Raw Updated",
          detail: {
            tool: "update_field"
          }
        }
      ],
      stateHash: "8c2edb3b264908f0b27ba2e199409e5875dcb3fe97e30f1bd6d6ea84edadb23b",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:update_list_field_dropdown_option": {
      effects: [
        {
          operation: "affinity.update_list_field_dropdown_option",
          account: "work",
          target: "Fixture Stage Two Updated Raw",
          detail: {
            tool: "update_list_field_dropdown_option"
          }
        }
      ],
      stateHash: "9bbcff47724c1a2b0cbf56ee98bf4008897b1da743d01bef34e3c6effa223c31",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:update_note": {
      effects: [
        {
          operation: "affinity.update_note",
          account: "work",
          target: "Fixture Note Raw Updated",
          detail: {
            tool: "update_note"
          }
        }
      ],
      stateHash: "89978f3e2c39c899829ba87938d163475ce10938e9b5f3624dfdf5e25c357294",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:update_opportunity": {
      effects: [
        {
          operation: "affinity.update_opportunity",
          account: "work",
          target: "Fixture Opportunity Raw Updated",
          detail: {
            tool: "update_opportunity"
          }
        }
      ],
      stateHash: "7de2accf05ab52face5df61cc0b8fed75e959992f2c2482bdf025dbdfc2f10bf",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:update_person": {
      effects: [
        {
          operation: "affinity.update_person",
          account: "work",
          target: "fixture.person.raw@example.test",
          detail: {
            tool: "update_person"
          }
        }
      ],
      stateHash: "dd2eb954124eef84dd3a71d7fb7059d297a32668e547c6babe49f612d14fec59",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:update_reminder": {
      effects: [
        {
          operation: "affinity.update_reminder",
          account: "work",
          target: "Fixture Reminder Raw Updated",
          detail: {
            tool: "update_reminder"
          }
        }
      ],
      stateHash: "1f3aa61d3cb07817ec015592d5e469cde2378977e248de7dd217f84d4ccce576",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:upsert_entity_field_values": {
      effects: [
        {
          operation: "affinity.upsert_entity_field_values",
          account: "work",
          target: "Fixture Raw Field Value",
          detail: {
            tool: "upsert_entity_field_values"
          }
        }
      ],
      stateHash: "d6fef93600cc8e624a271ea3137d1d4e6862138d1f04e2159e31b76e8e5823f5",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    },
    "mcp:upsert_list_entry_field_values": {
      effects: [
        {
          operation: "affinity.upsert_list_entry_field_values",
          account: "work",
          target: "Fixture Entry Raw Updated",
          detail: {
            tool: "upsert_list_entry_field_values"
          }
        }
      ],
      stateHash: "ecd77ecd91a9165e875a9176b90d97232287d8e28a305b13579734fd19f88f57",
      personalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
      meetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69"
    }
  }
})

export const EXPECTED_DRY_RUN_ANSWERS = deepFreeze({
  "affinity.delete-company": {
    output: {
      warning: "Deletes 1 companies permanently.",
      companies_preview: [
        {
          id: 2409,
          name: "Fixture Company Delete Action"
        }
      ],
      total: 1,
      related_totals: {
        list_entries: 0,
        partial: false
      }
    },
    content: [
      {
        type: "text",
        text: '{"warning":"Deletes 1 companies permanently.","companies_preview":[{"id":2409,"name":"Fixture Company Delete Action"}],"total":1,"related_totals":{"list_entries":0,"partial":false}}'
      }
    ]
  },
  "affinity.merge-companies": {
    output: {
      primary_company: {
        id: 2405,
        name: "Fixture Merge Action Primary"
      },
      duplicate_company: {
        id: 2406,
        name: "Fixture Merge Action Duplicate"
      },
      outcome: "local",
      warning: "Merges company 2406 into 2405."
    },
    content: [
      {
        type: "text",
        text: '{"primary_company":{"id":2405,"name":"Fixture Merge Action Primary"},"duplicate_company":{"id":2406,"name":"Fixture Merge Action Duplicate"},"outcome":"local","warning":"Merges company 2406 into 2405."}'
      }
    ]
  },
  "affinity.delete-list-field-dropdown-option": {
    output: {
      warning: "Deletes dropdown option 3 from Fixture Stage.",
      dropdown_option: {
        id: 3,
        text: "Fixture Stage Delete Action"
      },
      records_with_option: 0
    },
    content: [
      {
        type: "text",
        text: '{"warning":"Deletes dropdown option 3 from Fixture Stage.","dropdown_option":{"id":3,"text":"Fixture Stage Delete Action"},"records_with_option":0}'
      }
    ]
  },
  "affinity.delete-list-entries": {
    output: {
      warning: "Removes 1 entries from Fixture List.",
      entries_preview: [
        {
          id: 4403
        }
      ],
      total: 1,
      list_name: "Fixture List"
    },
    content: [
      {
        type: "text",
        text: '{"warning":"Removes 1 entries from Fixture List.","entries_preview":[{"id":4403}],"total":1,"list_name":"Fixture List"}'
      }
    ]
  },
  "affinity.delete-note": {
    output: {
      warning: "Deletes 1 notes permanently.",
      total: 1
    },
    content: [
      {
        type: "text",
        text: '{"warning":"Deletes 1 notes permanently.","total":1}'
      }
    ]
  },
  "affinity.delete-opportunity": {
    output: {
      warning: "Deletes 1 opportunities permanently.",
      opportunities_preview: [
        {
          id: 6403,
          name: "Fixture Opportunity Delete Action"
        }
      ],
      total: 1
    },
    content: [
      {
        type: "text",
        text: '{"warning":"Deletes 1 opportunities permanently.","opportunities_preview":[{"id":6403,"name":"Fixture Opportunity Delete Action"}],"total":1}'
      }
    ]
  },
  "affinity.delete-person": {
    output: {
      warning: "Deletes 1 people permanently.",
      persons_preview: [
        {
          id: 547,
          name: "Fixture Person Delete Action Synthetic"
        }
      ],
      total: 1,
      related_totals: {
        list_entries: 0,
        partial: false
      }
    },
    content: [
      {
        type: "text",
        text: '{"warning":"Deletes 1 people permanently.","persons_preview":[{"id":547,"name":"Fixture Person Delete Action Synthetic"}],"total":1,"related_totals":{"list_entries":0,"partial":false}}'
      }
    ]
  },
  "affinity.merge-persons": {
    output: {
      primary_person: {
        id: 543,
        name: "Fixture Merge Person Action Primary Synthetic"
      },
      duplicate_person: {
        id: 544,
        name: "Fixture Merge Person Action Duplicate Synthetic"
      },
      warning: "Merges person 544 into 543.",
      confirmation_required: true
    },
    content: [
      {
        type: "text",
        text: '{"primary_person":{"id":543,"name":"Fixture Merge Person Action Primary Synthetic"},"duplicate_person":{"id":544,"name":"Fixture Merge Person Action Duplicate Synthetic"},"warning":"Merges person 544 into 543.","confirmation_required":true}'
      }
    ]
  },
  "affinity.apply-suggested-field-updates": {
    output: {
      summary: "Preview only; nothing changed.",
      total: 0,
      warning: "No changes applied yet."
    },
    content: [
      {
        type: "text",
        text: '{"summary":"Preview only; nothing changed.","total":0,"warning":"No changes applied yet."}'
      }
    ]
  },
  "affinity.dismiss-suggested-field-updates": {
    output: {
      summary: "Preview only; nothing changed.",
      total: 0,
      warning: "No changes applied yet."
    },
    content: [
      {
        type: "text",
        text: '{"summary":"Preview only; nothing changed.","total":0,"warning":"No changes applied yet."}'
      }
    ]
  },
  "affinity.delete-field": {
    output: {
      warning: "Deletes field Fixture Field Delete Action and all its values.",
      field: {
        id: "field-216",
        name: "Fixture Field Delete Action"
      },
      records_with_values: null
    },
    content: [
      {
        type: "text",
        text: '{"warning":"Deletes field Fixture Field Delete Action and all its values.","field":{"id":"field-216","name":"Fixture Field Delete Action"},"records_with_values":null}'
      }
    ]
  },
  "mcp:apply_suggested_field_updates": {
    output: {
      summary: "Preview only; nothing changed.",
      total: 0,
      warning: "No changes applied yet."
    },
    content: [
      {
        type: "text",
        text: '{"summary":"Preview only; nothing changed.","total":0,"warning":"No changes applied yet."}'
      }
    ]
  },
  "mcp:delete_company": {
    output: {
      warning: "Deletes 1 companies permanently.",
      companies_preview: [
        {
          id: 2410,
          name: "Fixture Company Delete Raw"
        }
      ],
      total: 1,
      related_totals: {
        list_entries: 0,
        partial: false
      }
    },
    content: [
      {
        type: "text",
        text: '{"warning":"Deletes 1 companies permanently.","companies_preview":[{"id":2410,"name":"Fixture Company Delete Raw"}],"total":1,"related_totals":{"list_entries":0,"partial":false}}'
      }
    ]
  },
  "mcp:delete_field": {
    output: {
      warning: "Deletes field Fixture Field Delete Raw and all its values.",
      field: {
        id: "field-217",
        name: "Fixture Field Delete Raw"
      },
      records_with_values: null
    },
    content: [
      {
        type: "text",
        text: '{"warning":"Deletes field Fixture Field Delete Raw and all its values.","field":{"id":"field-217","name":"Fixture Field Delete Raw"},"records_with_values":null}'
      }
    ]
  },
  "mcp:delete_list_entries": {
    output: {
      warning: "Removes 1 entries from Fixture List.",
      entries_preview: [
        {
          id: 4404
        }
      ],
      total: 1,
      list_name: "Fixture List"
    },
    content: [
      {
        type: "text",
        text: '{"warning":"Removes 1 entries from Fixture List.","entries_preview":[{"id":4404}],"total":1,"list_name":"Fixture List"}'
      }
    ]
  },
  "mcp:delete_list_field_dropdown_option": {
    output: {
      warning: "Deletes dropdown option 4 from Fixture Stage.",
      dropdown_option: {
        id: 4,
        text: "Fixture Stage Delete Raw"
      },
      records_with_option: 0
    },
    content: [
      {
        type: "text",
        text: '{"warning":"Deletes dropdown option 4 from Fixture Stage.","dropdown_option":{"id":4,"text":"Fixture Stage Delete Raw"},"records_with_option":0}'
      }
    ]
  },
  "mcp:delete_note": {
    output: {
      warning: "Deletes 1 notes permanently.",
      total: 1
    },
    content: [
      {
        type: "text",
        text: '{"warning":"Deletes 1 notes permanently.","total":1}'
      }
    ]
  },
  "mcp:delete_opportunity": {
    output: {
      warning: "Deletes 1 opportunities permanently.",
      opportunities_preview: [
        {
          id: 6404,
          name: "Fixture Opportunity Delete Raw"
        }
      ],
      total: 1
    },
    content: [
      {
        type: "text",
        text: '{"warning":"Deletes 1 opportunities permanently.","opportunities_preview":[{"id":6404,"name":"Fixture Opportunity Delete Raw"}],"total":1}'
      }
    ]
  },
  "mcp:delete_person": {
    output: {
      warning: "Deletes 1 people permanently.",
      persons_preview: [
        {
          id: 548,
          name: "Fixture Person Delete Raw Synthetic"
        }
      ],
      total: 1,
      related_totals: {
        list_entries: 0,
        partial: false
      }
    },
    content: [
      {
        type: "text",
        text: '{"warning":"Deletes 1 people permanently.","persons_preview":[{"id":548,"name":"Fixture Person Delete Raw Synthetic"}],"total":1,"related_totals":{"list_entries":0,"partial":false}}'
      }
    ]
  },
  "mcp:dismiss_suggested_field_updates": {
    output: {
      summary: "Preview only; nothing changed.",
      total: 0,
      warning: "No changes applied yet."
    },
    content: [
      {
        type: "text",
        text: '{"summary":"Preview only; nothing changed.","total":0,"warning":"No changes applied yet."}'
      }
    ]
  },
  "mcp:merge_companies": {
    output: {
      primary_company: {
        id: 2407,
        name: "Fixture Merge Raw Primary"
      },
      duplicate_company: {
        id: 2408,
        name: "Fixture Merge Raw Duplicate"
      },
      outcome: "local",
      warning: "Merges company 2408 into 2407."
    },
    content: [
      {
        type: "text",
        text: '{"primary_company":{"id":2407,"name":"Fixture Merge Raw Primary"},"duplicate_company":{"id":2408,"name":"Fixture Merge Raw Duplicate"},"outcome":"local","warning":"Merges company 2408 into 2407."}'
      }
    ]
  },
  "mcp:merge_persons": {
    output: {
      primary_person: {
        id: 545,
        name: "Fixture Merge Person Raw Primary Synthetic"
      },
      duplicate_person: {
        id: 546,
        name: "Fixture Merge Person Raw Duplicate Synthetic"
      },
      warning: "Merges person 546 into 545.",
      confirmation_required: true
    },
    content: [
      {
        type: "text",
        text: '{"primary_person":{"id":545,"name":"Fixture Merge Person Raw Primary Synthetic"},"duplicate_person":{"id":546,"name":"Fixture Merge Person Raw Duplicate Synthetic"},"warning":"Merges person 546 into 545.","confirmation_required":true}'
      }
    ]
  }
})

const dryRunErrors: Record<string, string> = {
  "affinity.create-company": "UNAVAILABLE: invalid create_company fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.send-feedback": "UNAVAILABLE: invalid send_feedback fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.create-field": "UNAVAILABLE: invalid create_field fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.create-list-field-dropdown-option":
    "UNAVAILABLE: invalid create_list_field_dropdown_option fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.create-interaction":
    "UNAVAILABLE: invalid create_interaction fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.create-list": "UNAVAILABLE: invalid create_list fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.create-list-entry": "UNAVAILABLE: invalid create_list_entry fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.create-note": "UNAVAILABLE: invalid create_note fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.create-opportunity":
    "UNAVAILABLE: invalid create_opportunity fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.create-person": "UNAVAILABLE: invalid create_person fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.create-reminder": "UNAVAILABLE: invalid create_reminder fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.update-company": "UNAVAILABLE: invalid update_company fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.update-list-field-dropdown-option":
    "UNAVAILABLE: invalid update_list_field_dropdown_option fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.upsert-entity-field-values":
    "UNAVAILABLE: invalid upsert_entity_field_values fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.upsert-list-entry-field-values":
    "UNAVAILABLE: invalid upsert_list_entry_field_values fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.update-note": "UNAVAILABLE: invalid update_note fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.update-opportunity":
    "UNAVAILABLE: invalid update_opportunity fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.update-person": "UNAVAILABLE: invalid update_person fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.update-reminder": "UNAVAILABLE: invalid update_reminder fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.delete-reminder": "UNAVAILABLE: invalid delete_reminder fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.update-field": "UNAVAILABLE: invalid update_field fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "affinity.suggest-field-updates":
    "UNAVAILABLE: invalid suggest_field_updates fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:create_company": "UNAVAILABLE: invalid create_company fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:create_field": "UNAVAILABLE: invalid create_field fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:create_interaction": "UNAVAILABLE: invalid create_interaction fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:create_list": "UNAVAILABLE: invalid create_list fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:create_list_entry": "UNAVAILABLE: invalid create_list_entry fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:create_list_field_dropdown_option":
    "UNAVAILABLE: invalid create_list_field_dropdown_option fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:create_note": "UNAVAILABLE: invalid create_note fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:create_opportunity": "UNAVAILABLE: invalid create_opportunity fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:create_person": "UNAVAILABLE: invalid create_person fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:create_reminder": "UNAVAILABLE: invalid create_reminder fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:delete_reminder": "UNAVAILABLE: invalid delete_reminder fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:send_feedback": "UNAVAILABLE: invalid send_feedback fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:suggest_field_updates":
    "UNAVAILABLE: invalid suggest_field_updates fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:update_company": "UNAVAILABLE: invalid update_company fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:update_field": "UNAVAILABLE: invalid update_field fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:update_list_field_dropdown_option":
    "UNAVAILABLE: invalid update_list_field_dropdown_option fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:update_note": "UNAVAILABLE: invalid update_note fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:update_opportunity": "UNAVAILABLE: invalid update_opportunity fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:update_person": "UNAVAILABLE: invalid update_person fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:update_reminder": "UNAVAILABLE: invalid update_reminder fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:upsert_entity_field_values":
    "UNAVAILABLE: invalid upsert_entity_field_values fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool",
  "mcp:upsert_list_entry_field_values":
    "UNAVAILABLE: invalid upsert_list_entry_field_values fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool"
}
const uploadSuffix = ["upload", "token"].join("-")
const downloadSuffix = ["download", "token"].join("-")
const uploadField = ["upload", "token"].join("_")
const downloadField = ["download", "token"].join("_")
const dryRunMessage = (field: string) =>
  `UNAVAILABLE: invalid issue_entity_files_${field} fixture request: $.confirm is not a declared argument; $.confirm is not a declared argument for this tool`
dryRunErrors[`affinity.issue-entity-files-${uploadSuffix}`] = dryRunMessage(uploadField)
dryRunErrors[`affinity.issue-entity-files-${downloadSuffix}`] = dryRunMessage(downloadField)
dryRunErrors[`mcp:issue_entity_files_${downloadField}`] = dryRunMessage(downloadField)
dryRunErrors[`mcp:issue_entity_files_${uploadField}`] = dryRunMessage(uploadField)
export const EXPECTED_UNSUPPORTED_DRY_RUN_ERRORS = deepFreeze(dryRunErrors)
