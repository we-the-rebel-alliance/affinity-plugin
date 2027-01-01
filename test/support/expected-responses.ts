/**
 * Independent snapshot of the complete adapter answers for every fixture action and raw MCP mutation.
 *
 * Generated once from the intended request/response shapes and kept separate from the fixture implementation; tests
 * compare both direct adapter answers and public host answers against these deep-frozen references.
 */
import { deepFreeze } from "./expected-requests.ts"

const EXPECTED_ADAPTER_ANSWERS_VALUE: Readonly<Record<string, unknown>> = {
  "affinity.create-company": {
    output: {
      data: {
        id: 9000,
        name: "Fixture Created Company Action",
        domain: "fixture-created-company-action.example.test"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"name":"Fixture Created Company Action","domain":"fixture-created-company-action.example.test"}}'
      }
    ]
  },
  "affinity.send-feedback": {
    output: {
      id: 9000,
      sent: true,
      subject: "Fixture Feedback Action"
    },
    content: [
      {
        type: "text",
        text: '{"id":9000,"sent":true,"subject":"Fixture Feedback Action"}'
      }
    ]
  },
  "affinity.create-field": {
    output: {
      data: {
        id: "field-9000",
        name: "Fixture Created Field Action",
        valueType: "text",
        allowsMultiple: false,
        isRequired: false
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":"field-9000","name":"Fixture Created Field Action","valueType":"text","allowsMultiple":false,"isRequired":false}}'
      }
    ]
  },
  "affinity.create-list-field-dropdown-option": {
    output: {
      data: {
        id: 9000,
        text: "Fixture Stage Created Action",
        rank: 5
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"text":"Fixture Stage Created Action","rank":5}}'
      }
    ]
  },
  "affinity.create-interaction": {
    output: {
      data: {
        id: 9000,
        interaction_type: "email",
        date: "2027-01-05T09:00:00Z",
        person_ids: [541],
        content: "Fixture Interaction Action"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"interaction_type":"email","date":"2027-01-05T09:00:00Z","person_ids":[541],"content":"Fixture Interaction Action"}}'
      }
    ]
  },
  "affinity.create-list": {
    output: {
      data: {
        id: 9000,
        name: "Fixture Created List Action",
        entityType: 1,
        isPublic: false
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"name":"Fixture Created List Action","entityType":1,"isPublic":false}}'
      }
    ]
  },
  "affinity.create-list-entry": {
    output: {
      data: {
        id: 9000,
        listId: 3401,
        entityId: 2411,
        entityType: 1,
        fields: {}
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"listId":3401,"entityId":2411,"entityType":1,"fields":{}}}'
      }
    ]
  },
  "affinity.create-note": {
    output: {
      data: {
        id: 9000,
        noteType: "plain",
        content: "Fixture Created Note Action",
        companyIds: [2403]
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"noteType":"plain","content":"Fixture Created Note Action","companyIds":[2403]}}'
      }
    ]
  },
  "affinity.create-opportunity": {
    output: {
      data: {
        id: 9000,
        name: "Fixture Created Opportunity Action",
        listId: 3401
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"name":"Fixture Created Opportunity Action","listId":3401}}'
      }
    ]
  },
  "affinity.create-person": {
    output: {
      data: {
        id: 9000,
        firstName: "Fixture Created Person Action",
        lastName: "Synthetic"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"firstName":"Fixture Created Person Action","lastName":"Synthetic"}}'
      }
    ]
  },
  "affinity.create-reminder": {
    output: {
      data: {
        id: 9000,
        content: "Fixture Created Reminder Action"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"content":"Fixture Created Reminder Action"}}'
      }
    ]
  },
  "affinity.update-company": {
    output: {
      data: {
        id: 2401,
        name: "Fixture Company Action Updated",
        domain: "fixture-company-action-initial.example.test"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":2401,"name":"Fixture Company Action Updated","domain":"fixture-company-action-initial.example.test"}}'
      }
    ]
  },
  "affinity.delete-company": {
    output: {
      deleted: true,
      deleted_ids: [2409],
      deleted_count: 1
    },
    content: [
      {
        type: "text",
        text: '{"deleted":true,"deleted_ids":[2409],"deleted_count":1}'
      }
    ]
  },
  "affinity.merge-companies": {
    output: {
      data: {
        id: 2405,
        name: "Fixture Merge Action Primary",
        domain: "fixture-merge-action-primary.example.test",
        merged: [2406]
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":2405,"name":"Fixture Merge Action Primary","domain":"fixture-merge-action-primary.example.test","merged":[2406]}}'
      }
    ]
  },
  "affinity.update-list-field-dropdown-option": {
    output: {
      data: {
        id: 1,
        text: "Fixture Stage One Updated Action",
        rank: 1
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":1,"text":"Fixture Stage One Updated Action","rank":1}}'
      }
    ]
  },
  "affinity.delete-list-field-dropdown-option": {
    output: {
      deleted: true,
      dropdown_option_id: 3
    },
    content: [
      {
        type: "text",
        text: '{"deleted":true,"dropdown_option_id":3}'
      }
    ]
  },
  "affinity.delete-list-entries": {
    output: {
      deleted: true,
      deleted_ids: [4403],
      deleted_count: 1
    },
    content: [
      {
        type: "text",
        text: '{"deleted":true,"deleted_ids":[4403],"deleted_count":1}'
      }
    ]
  },
  "affinity.upsert-entity-field-values": {
    output: {
      data: {
        entity_type: "1",
        entity_id: 2403,
        field_values: {
          "field-212": "Fixture Action Field Value"
        }
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"entity_type":"1","entity_id":2403,"field_values":{"field-212":"Fixture Action Field Value"}}}'
      }
    ]
  },
  "affinity.upsert-list-entry-field-values": {
    output: {
      data: {
        id: 4401,
        listId: 3401,
        entityId: 2403,
        entityType: 1,
        fields: {
          "field-201": 1,
          "field-202": 111111,
          "field-203": "Fixture Entry Action Updated"
        }
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":4401,"listId":3401,"entityId":2403,"entityType":1,"fields":{"field-201":1,"field-202":111111,"field-203":"Fixture Entry Action Updated"}}}'
      }
    ]
  },
  "affinity.update-note": {
    output: {
      data: {
        id: 5401,
        noteType: "plain",
        content: "Fixture Note Action Updated"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":5401,"noteType":"plain","content":"Fixture Note Action Updated"}}'
      }
    ]
  },
  "affinity.delete-note": {
    output: {
      deleted: true,
      deleted_ids: [5403]
    },
    content: [
      {
        type: "text",
        text: '{"deleted":true,"deleted_ids":[5403]}'
      }
    ]
  },
  "affinity.update-opportunity": {
    output: {
      data: {
        id: 6401,
        name: "Fixture Opportunity Action Updated"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":6401,"name":"Fixture Opportunity Action Updated"}}'
      }
    ]
  },
  "affinity.delete-opportunity": {
    output: {
      deleted: true,
      deleted_ids: [6403]
    },
    content: [
      {
        type: "text",
        text: '{"deleted":true,"deleted_ids":[6403]}'
      }
    ]
  },
  "affinity.update-person": {
    output: {
      data: {
        id: 541,
        firstName: "Fixture Person Action Updated",
        lastName: "Synthetic",
        emails: ["fixture.person.action@example.test"]
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":541,"firstName":"Fixture Person Action Updated","lastName":"Synthetic","emails":["fixture.person.action@example.test"]}}'
      }
    ]
  },
  "affinity.delete-person": {
    output: {
      deleted: true,
      deleted_ids: [547]
    },
    content: [
      {
        type: "text",
        text: '{"deleted":true,"deleted_ids":[547]}'
      }
    ]
  },
  "affinity.merge-persons": {
    output: {
      data: {
        id: 543,
        merged: [544]
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":543,"merged":[544]}}'
      }
    ]
  },
  "affinity.update-reminder": {
    output: {
      data: {
        id: 7401,
        content: "Fixture Reminder Action Updated"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":7401,"content":"Fixture Reminder Action Updated"}}'
      }
    ]
  },
  "affinity.delete-reminder": {
    output: {
      deleted: true,
      reminder_id: 7403
    },
    content: [
      {
        type: "text",
        text: '{"deleted":true,"reminder_id":7403}'
      }
    ]
  },
  "affinity.issue-entity-files-upload-token": {
    output: {
      url: "https://api.affinity.co/files/example-upload",
      token: "upload-9000",
      expiresAt: "2026-12-01T00:00:00Z"
    },
    content: [
      {
        type: "text",
        text: '{"url":"https://api.affinity.co/files/example-upload","token":"upload-9000","expiresAt":"2026-12-01T00:00:00Z"}'
      }
    ]
  },
  "affinity.issue-entity-files-download-token": {
    output: {
      url: "https://api.affinity.co/files/example-download",
      expiresAt: "2026-12-01T00:00:00Z"
    },
    content: [
      {
        type: "text",
        text: '{"url":"https://api.affinity.co/files/example-download","expiresAt":"2026-12-01T00:00:00Z"}'
      }
    ]
  },
  "affinity.update-field": {
    output: {
      data: {
        id: "field-212",
        name: "Fixture Field Action Updated",
        valueType: "text"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":"field-212","name":"Fixture Field Action Updated","valueType":"text"}}'
      }
    ]
  },
  "affinity.apply-suggested-field-updates": {
    output: {
      data: {
        id: 9000,
        tool: "apply_suggested_field_updates",
        input: {
          suggested_field_update_id: "11111111-1111-4111-8111-111111111111",
          accept: null,
          accept_all: false,
          reject: null,
          edits: null,
          confirm: true
        }
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"tool":"apply_suggested_field_updates","input":{"suggested_field_update_id":"11111111-1111-4111-8111-111111111111","accept":null,"accept_all":false,"reject":null,"edits":null,"confirm":true}}}'
      }
    ]
  },
  "affinity.dismiss-suggested-field-updates": {
    output: {
      data: {
        id: 9000,
        tool: "dismiss_suggested_field_updates",
        input: {
          suggested_field_update_id: "33333333-3333-4333-8333-333333333333",
          confirm: true
        }
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"tool":"dismiss_suggested_field_updates","input":{"suggested_field_update_id":"33333333-3333-4333-8333-333333333333","confirm":true}}}'
      }
    ]
  },
  "affinity.suggest-field-updates": {
    output: {
      data: {
        id: 9000,
        tool: "suggest_field_updates",
        input: {
          note_id: null,
          meeting_id: null,
          note_url: "https://example.test/fixture-note-action"
        }
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"tool":"suggest_field_updates","input":{"note_id":null,"meeting_id":null,"note_url":"https://example.test/fixture-note-action"}}}'
      }
    ]
  },
  "affinity.delete-field": {
    output: {
      deleted: true,
      field_id: "field-216"
    },
    content: [
      {
        type: "text",
        text: '{"deleted":true,"field_id":"field-216"}'
      }
    ]
  },
  "mcp:apply_suggested_field_updates": {
    output: {
      data: {
        id: 9000,
        tool: "apply_suggested_field_updates",
        input: {
          suggested_field_update_id: "22222222-2222-4222-8222-222222222222",
          accept: null,
          accept_all: false,
          reject: null,
          edits: null,
          confirm: true
        }
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"tool":"apply_suggested_field_updates","input":{"suggested_field_update_id":"22222222-2222-4222-8222-222222222222","accept":null,"accept_all":false,"reject":null,"edits":null,"confirm":true}}}'
      }
    ]
  },
  "mcp:create_company": {
    output: {
      data: {
        id: 9000,
        name: "Fixture Created Company Raw",
        domain: "fixture-created-company-raw.example.test"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"name":"Fixture Created Company Raw","domain":"fixture-created-company-raw.example.test"}}'
      }
    ]
  },
  "mcp:create_field": {
    output: {
      data: {
        id: "field-9000",
        name: "Fixture Created Field Raw",
        valueType: "text",
        allowsMultiple: true,
        isRequired: true
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":"field-9000","name":"Fixture Created Field Raw","valueType":"text","allowsMultiple":true,"isRequired":true}}'
      }
    ]
  },
  "mcp:create_interaction": {
    output: {
      data: {
        id: 9000,
        interaction_type: "email",
        date: "2027-01-06T10:00:00Z",
        person_ids: [542],
        content: "Fixture Interaction Raw"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"interaction_type":"email","date":"2027-01-06T10:00:00Z","person_ids":[542],"content":"Fixture Interaction Raw"}}'
      }
    ]
  },
  "mcp:create_list": {
    output: {
      data: {
        id: 9000,
        name: "Fixture Created List Raw",
        entityType: 1,
        isPublic: true
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"name":"Fixture Created List Raw","entityType":1,"isPublic":true}}'
      }
    ]
  },
  "mcp:create_list_entry": {
    output: {
      data: {
        id: 9000,
        listId: 3401,
        entityId: 2412,
        entityType: 1,
        fields: {}
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"listId":3401,"entityId":2412,"entityType":1,"fields":{}}}'
      }
    ]
  },
  "mcp:create_list_field_dropdown_option": {
    output: {
      data: {
        id: 9000,
        text: "Fixture Stage Created Raw",
        rank: 6
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"text":"Fixture Stage Created Raw","rank":6}}'
      }
    ]
  },
  "mcp:create_note": {
    output: {
      data: {
        id: 9000,
        noteType: "plain",
        content: "Fixture Created Note Raw",
        companyIds: [2404]
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"noteType":"plain","content":"Fixture Created Note Raw","companyIds":[2404]}}'
      }
    ]
  },
  "mcp:create_opportunity": {
    output: {
      data: {
        id: 9000,
        name: "Fixture Created Opportunity Raw",
        listId: 3401
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"name":"Fixture Created Opportunity Raw","listId":3401}}'
      }
    ]
  },
  "mcp:create_person": {
    output: {
      data: {
        id: 9000,
        firstName: "Fixture Created Person Raw",
        lastName: "Synthetic"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"firstName":"Fixture Created Person Raw","lastName":"Synthetic"}}'
      }
    ]
  },
  "mcp:create_reminder": {
    output: {
      data: {
        id: 9000,
        content: "Fixture Created Reminder Raw"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"content":"Fixture Created Reminder Raw"}}'
      }
    ]
  },
  "mcp:delete_company": {
    output: {
      deleted: true,
      deleted_ids: [2410],
      deleted_count: 1
    },
    content: [
      {
        type: "text",
        text: '{"deleted":true,"deleted_ids":[2410],"deleted_count":1}'
      }
    ]
  },
  "mcp:delete_field": {
    output: {
      deleted: true,
      field_id: "field-217"
    },
    content: [
      {
        type: "text",
        text: '{"deleted":true,"field_id":"field-217"}'
      }
    ]
  },
  "mcp:delete_list_entries": {
    output: {
      deleted: true,
      deleted_ids: [4404],
      deleted_count: 1
    },
    content: [
      {
        type: "text",
        text: '{"deleted":true,"deleted_ids":[4404],"deleted_count":1}'
      }
    ]
  },
  "mcp:delete_list_field_dropdown_option": {
    output: {
      deleted: true,
      dropdown_option_id: 4
    },
    content: [
      {
        type: "text",
        text: '{"deleted":true,"dropdown_option_id":4}'
      }
    ]
  },
  "mcp:delete_note": {
    output: {
      deleted: true,
      deleted_ids: [5404]
    },
    content: [
      {
        type: "text",
        text: '{"deleted":true,"deleted_ids":[5404]}'
      }
    ]
  },
  "mcp:delete_opportunity": {
    output: {
      deleted: true,
      deleted_ids: [6404]
    },
    content: [
      {
        type: "text",
        text: '{"deleted":true,"deleted_ids":[6404]}'
      }
    ]
  },
  "mcp:delete_person": {
    output: {
      deleted: true,
      deleted_ids: [548]
    },
    content: [
      {
        type: "text",
        text: '{"deleted":true,"deleted_ids":[548]}'
      }
    ]
  },
  "mcp:delete_reminder": {
    output: {
      deleted: true,
      reminder_id: 7404
    },
    content: [
      {
        type: "text",
        text: '{"deleted":true,"reminder_id":7404}'
      }
    ]
  },
  "mcp:dismiss_suggested_field_updates": {
    output: {
      data: {
        id: 9000,
        tool: "dismiss_suggested_field_updates",
        input: {
          suggested_field_update_id: "44444444-4444-4444-8444-444444444444",
          confirm: true
        }
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"tool":"dismiss_suggested_field_updates","input":{"suggested_field_update_id":"44444444-4444-4444-8444-444444444444","confirm":true}}}'
      }
    ]
  },
  "mcp:issue_entity_files_download_token": {
    output: {
      url: "https://api.affinity.co/files/example-download",
      expiresAt: "2026-12-01T00:00:00Z"
    },
    content: [
      {
        type: "text",
        text: '{"url":"https://api.affinity.co/files/example-download","expiresAt":"2026-12-01T00:00:00Z"}'
      }
    ]
  },
  "mcp:issue_entity_files_upload_token": {
    output: {
      url: "https://api.affinity.co/files/example-upload",
      token: "upload-9000",
      expiresAt: "2026-12-01T00:00:00Z"
    },
    content: [
      {
        type: "text",
        text: '{"url":"https://api.affinity.co/files/example-upload","token":"upload-9000","expiresAt":"2026-12-01T00:00:00Z"}'
      }
    ]
  },
  "mcp:merge_companies": {
    output: {
      data: {
        id: 2407,
        name: "Fixture Merge Raw Primary",
        domain: "fixture-merge-raw-primary.example.test",
        merged: [2408]
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":2407,"name":"Fixture Merge Raw Primary","domain":"fixture-merge-raw-primary.example.test","merged":[2408]}}'
      }
    ]
  },
  "mcp:merge_persons": {
    output: {
      data: {
        id: 545,
        merged: [546]
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":545,"merged":[546]}}'
      }
    ]
  },
  "mcp:send_feedback": {
    output: {
      id: 9000,
      sent: true,
      subject: "Fixture Feedback Raw"
    },
    content: [
      {
        type: "text",
        text: '{"id":9000,"sent":true,"subject":"Fixture Feedback Raw"}'
      }
    ]
  },
  "mcp:suggest_field_updates": {
    output: {
      data: {
        id: 9000,
        tool: "suggest_field_updates",
        input: {
          note_id: null,
          meeting_id: null,
          note_url: "https://example.test/fixture-note-raw"
        }
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":9000,"tool":"suggest_field_updates","input":{"note_id":null,"meeting_id":null,"note_url":"https://example.test/fixture-note-raw"}}}'
      }
    ]
  },
  "mcp:update_company": {
    output: {
      data: {
        id: 2402,
        name: "Fixture Company Raw Initial",
        domain: "fixture-company-raw-updated.example.test"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":2402,"name":"Fixture Company Raw Initial","domain":"fixture-company-raw-updated.example.test"}}'
      }
    ]
  },
  "mcp:update_field": {
    output: {
      data: {
        id: "field-213",
        name: "Fixture Field Raw Updated",
        valueType: "text"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":"field-213","name":"Fixture Field Raw Updated","valueType":"text"}}'
      }
    ]
  },
  "mcp:update_list_field_dropdown_option": {
    output: {
      data: {
        id: 2,
        text: "Fixture Stage Two Updated Raw",
        rank: 2
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":2,"text":"Fixture Stage Two Updated Raw","rank":2}}'
      }
    ]
  },
  "mcp:update_note": {
    output: {
      data: {
        id: 5402,
        noteType: "plain",
        content: "Fixture Note Raw Updated"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":5402,"noteType":"plain","content":"Fixture Note Raw Updated"}}'
      }
    ]
  },
  "mcp:update_opportunity": {
    output: {
      data: {
        id: 6402,
        name: "Fixture Opportunity Raw Updated"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":6402,"name":"Fixture Opportunity Raw Updated"}}'
      }
    ]
  },
  "mcp:update_person": {
    output: {
      data: {
        id: 542,
        firstName: "Fixture Person Raw Updated",
        lastName: "Synthetic",
        emails: ["fixture.person.raw@example.test"]
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":542,"firstName":"Fixture Person Raw Updated","lastName":"Synthetic","emails":["fixture.person.raw@example.test"]}}'
      }
    ]
  },
  "mcp:update_reminder": {
    output: {
      data: {
        id: 7402,
        content: "Fixture Reminder Raw Updated"
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":7402,"content":"Fixture Reminder Raw Updated"}}'
      }
    ]
  },
  "mcp:upsert_entity_field_values": {
    output: {
      data: {
        entity_type: "1",
        entity_id: 2404,
        field_values: {
          "field-212": "Fixture Raw Field Value"
        }
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"entity_type":"1","entity_id":2404,"field_values":{"field-212":"Fixture Raw Field Value"}}}'
      }
    ]
  },
  "mcp:upsert_list_entry_field_values": {
    output: {
      data: {
        id: 4402,
        listId: 3401,
        entityId: 2404,
        entityType: 1,
        fields: {
          "field-201": 2,
          "field-202": 222222,
          "field-203": "Fixture Entry Raw Updated"
        }
      }
    },
    content: [
      {
        type: "text",
        text: '{"data":{"id":4402,"listId":3401,"entityId":2404,"entityType":1,"fields":{"field-201":2,"field-202":222222,"field-203":"Fixture Entry Raw Updated"}}}'
      }
    ]
  }
}

export const EXPECTED_ADAPTER_ANSWERS = deepFreeze(EXPECTED_ADAPTER_ANSWERS_VALUE)
