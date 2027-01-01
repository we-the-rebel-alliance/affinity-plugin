/**
 * Independent snapshot of personal profile effect metadata and complete final state hashes.
 */
import { deepFreeze } from "./expected-requests.ts"

export const EXPECTED_PERSONAL_EFFECTS = deepFreeze({
  initialPersonalHash: "7aba38bb8dec02939b47a1f4444a999b92b2752618cc0bca152415d80f72c52d",
  initialWorkHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058",
  initialMeetingsHash: "99895d299e18cb431e531fda9f91cd785b55094102eddfa8a666874ac0954e69",
  cases: {
    "affinity.create-company": {
      effects: [
        {
          operation: "affinity.create_company",
          account: "personal",
          target: "personal-created-company-action.example.test",
          detail: {
            tool: "create_company"
          }
        }
      ],
      stateHash: "dd88adb5395496e3debaddf32db5cf51694e93cc1841002d50a52ae4f19cc50b",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.send-feedback": {
      effects: [
        {
          operation: "affinity.send_feedback",
          account: "personal",
          target: "Personal Feedback Action",
          detail: {
            tool: "send_feedback"
          }
        }
      ],
      stateHash: "5181547ede321b5a912f00716c4f0c61311efdfe4083f472745792ba3b10bc44",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.create-field": {
      effects: [
        {
          operation: "affinity.create_field",
          account: "personal",
          target: "Personal Created Field Action",
          detail: {
            tool: "create_field"
          }
        }
      ],
      stateHash: "fa2acfe83fb402ec492b1feeaa350406566b9dfa6955fb5abf973aa714ac30cd",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.create-list-field-dropdown-option": {
      effects: [
        {
          operation: "affinity.create_list_field_dropdown_option",
          account: "personal",
          target: "Personal Stage Created Action",
          detail: {
            tool: "create_list_field_dropdown_option"
          }
        }
      ],
      stateHash: "32cd464abe4b02388d7b331670f9ed4bdfa87b792a0a6e67d1912f1d10188369",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.create-interaction": {
      effects: [
        {
          operation: "affinity.create_interaction",
          account: "personal",
          target: "Personal Interaction Action",
          detail: {
            tool: "create_interaction"
          }
        }
      ],
      stateHash: "def1c652cdd0e1776fa57b2f1307f925ef6e02f332aabd48f8c8bda410f48214",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.create-list": {
      effects: [
        {
          operation: "affinity.create_list",
          account: "personal",
          target: "Personal Created List Action",
          detail: {
            tool: "create_list"
          }
        }
      ],
      stateHash: "1d2e1cbb3ea15ebd6902ed0b4c39e3b5e7eb4550c851d4b9d4477f8227245625",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.create-list-entry": {
      effects: [
        {
          operation: "affinity.create_list_entry",
          account: "personal",
          target: "fixture-personal-entry-action.example.test",
          detail: {
            tool: "create_list_entry"
          }
        }
      ],
      stateHash: "6313b515bf6be426d490a1ae7f12d120f2b96dbc72e05b5c6e89784e3b98930e",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.create-note": {
      effects: [
        {
          operation: "affinity.create_note",
          account: "personal",
          target: "Personal Created Note Action",
          detail: {
            tool: "create_note"
          }
        }
      ],
      stateHash: "7ed4364e776c01bebe22110644fbff75f331674a43e9e62461051d5c11a5f07a",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.create-opportunity": {
      effects: [
        {
          operation: "affinity.create_opportunity",
          account: "personal",
          target: "Personal Created Opportunity Action",
          detail: {
            tool: "create_opportunity"
          }
        }
      ],
      stateHash: "f58d899d2a701c05861ba736de9d257fd15f89170744de53cfa1364a31f7c0dc",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.create-person": {
      effects: [
        {
          operation: "affinity.create_person",
          account: "personal",
          target: "personal.created.person.action@example.test",
          detail: {
            tool: "create_person"
          }
        }
      ],
      stateHash: "b68ee41f9d9cedd061a76ce95d481a73709c200a7a954c16a819ee19e92572f5",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.create-reminder": {
      effects: [
        {
          operation: "affinity.create_reminder",
          account: "personal",
          target: "fixture-personal-reminder-action.example.test",
          detail: {
            tool: "create_reminder"
          }
        }
      ],
      stateHash: "e6e5979f0dd05743cde4ac2726a04a4ad2c240c1b523c4b8091933121318c24b",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.update-company": {
      effects: [
        {
          operation: "affinity.update_company",
          account: "personal",
          target: "Personal Company Action Updated",
          detail: {
            tool: "update_company"
          }
        }
      ],
      stateHash: "e167f3a32f53a5f4b01d136f9c014ae543eabd89c5166c3d7ff5fb9d452a151a",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.delete-company": {
      effects: [
        {
          operation: "affinity.delete_company",
          account: "personal",
          target: "fixture-personal-delete-action.example.test",
          detail: {
            tool: "delete_company"
          }
        }
      ],
      stateHash: "e8b8fc82aae10805d0e1d7a87db5a76ed765ca635c0d68fb98315d53ecb178a8",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.merge-companies": {
      effects: [
        {
          operation: "affinity.merge_companies",
          account: "personal",
          target: "fixture-personal-merge-action-duplicate.example.test",
          detail: {
            tool: "merge_companies"
          }
        }
      ],
      stateHash: "383d3d25688bafec1c7f7b92cf2c7d1353a5093f42e251d692995d7e371fe472",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.update-list-field-dropdown-option": {
      effects: [
        {
          operation: "affinity.update_list_field_dropdown_option",
          account: "personal",
          target: "Personal Stage One Updated Action",
          detail: {
            tool: "update_list_field_dropdown_option"
          }
        }
      ],
      stateHash: "87c9da06422af5056c9b2558d1a185d9aca8e10331f835899eae1c36f5e55339",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.delete-list-field-dropdown-option": {
      effects: [
        {
          operation: "affinity.delete_list_field_dropdown_option",
          account: "personal",
          target: "Personal Stage Delete Action",
          detail: {
            tool: "delete_list_field_dropdown_option"
          }
        }
      ],
      stateHash: "94368326e1822d093eb368fa4c7899789d8c16213508d9df6a27c8f94b555b98",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.delete-list-entries": {
      effects: [
        {
          operation: "affinity.delete_list_entries",
          account: "personal",
          target: "Personal Entry Delete Action",
          detail: {
            tool: "delete_list_entries"
          }
        }
      ],
      stateHash: "ff0724d2360b68402fe2fcf32611291925c0892c9ff6b31206207d52712d7a04",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.upsert-entity-field-values": {
      effects: [
        {
          operation: "affinity.upsert_entity_field_values",
          account: "personal",
          target: "Personal Action Field Value",
          detail: {
            tool: "upsert_entity_field_values"
          }
        }
      ],
      stateHash: "bb58db4719682e0741b72e004ff0be4a94e629c54dce62ac2583ba20414e4fc8",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.upsert-list-entry-field-values": {
      effects: [
        {
          operation: "affinity.upsert_list_entry_field_values",
          account: "personal",
          target: "Personal Entry Action Updated",
          detail: {
            tool: "upsert_list_entry_field_values"
          }
        }
      ],
      stateHash: "9e49f2c8ac7713d40910b914227213b3e1fb0de3b9cda1794223c26dfd030399",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.update-note": {
      effects: [
        {
          operation: "affinity.update_note",
          account: "personal",
          target: "Personal Note Action Updated",
          detail: {
            tool: "update_note"
          }
        }
      ],
      stateHash: "d10096c9fedaddb77a5b65ae83004a1acf4a8c13015173dc081eea22e321b56d",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.delete-note": {
      effects: [
        {
          operation: "affinity.delete_note",
          account: "personal",
          target: "Personal Note Delete Action",
          detail: {
            tool: "delete_note"
          }
        }
      ],
      stateHash: "622af20c1456a97ed43c44922fde9e591cea7a34160e5c0fe3f3e5b3e68f0618",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.update-opportunity": {
      effects: [
        {
          operation: "affinity.update_opportunity",
          account: "personal",
          target: "Personal Opportunity Action Updated",
          detail: {
            tool: "update_opportunity"
          }
        }
      ],
      stateHash: "5d4d5891c25660df0b4fc28a5aab07c2ba56a07c4e478a0d4f943fa992569459",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.delete-opportunity": {
      effects: [
        {
          operation: "affinity.delete_opportunity",
          account: "personal",
          target: "Personal Opportunity Delete Action",
          detail: {
            tool: "delete_opportunity"
          }
        }
      ],
      stateHash: "b1f8d7784ad2fe237e2781f58beaa010b0222aaa1fc8d29df40b76cc931b678e",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.update-person": {
      effects: [
        {
          operation: "affinity.update_person",
          account: "personal",
          target: "personal.person.action@example.test",
          detail: {
            tool: "update_person"
          }
        }
      ],
      stateHash: "4fee7d7c5e40aa81b018bf106150489123b995c294a3f5c9aa3fc785d73ac35e",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.delete-person": {
      effects: [
        {
          operation: "affinity.delete_person",
          account: "personal",
          target: "personal.delete.action@example.test",
          detail: {
            tool: "delete_person"
          }
        }
      ],
      stateHash: "d0608d2c21a57220d2e79a1d36c6f23bd76ca551ed8f16ce0cfc08eb24ee85a3",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.merge-persons": {
      effects: [
        {
          operation: "affinity.merge_persons",
          account: "personal",
          target: "personal.merge.action.duplicate@example.test",
          detail: {
            tool: "merge_persons"
          }
        }
      ],
      stateHash: "572e5284378ea695f2600552867b82669685c27d89b6de95471dd65a1d9508cc",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.update-reminder": {
      effects: [
        {
          operation: "affinity.update_reminder",
          account: "personal",
          target: "Personal Reminder Action Updated",
          detail: {
            tool: "update_reminder"
          }
        }
      ],
      stateHash: "92cbbeebbbdfb464ea3040fcf431a286116bf9570ce5e70e7993ab7a1eff37cf",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.delete-reminder": {
      effects: [
        {
          operation: "affinity.delete_reminder",
          account: "personal",
          target: "Personal Reminder Delete Action",
          detail: {
            tool: "delete_reminder"
          }
        }
      ],
      stateHash: "eb4ec12fda09eef4f4544cc41306b715d78d1e3feeefc355b1667345d28454c1",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.issue-entity-files-upload-token": {
      effects: [
        {
          operation: "affinity.issue_entity_files_upload_token",
          account: "personal",
          target: "personal-upload-action.txt",
          detail: {
            tool: "issue_entity_files_upload_token"
          }
        }
      ],
      stateHash: "70d410ae3529069545221ecf5909495d963bdd5f0969181538e626bb6c637efa",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.issue-entity-files-download-token": {
      effects: [
        {
          operation: "affinity.issue_entity_files_download_token",
          account: "personal",
          target: "download",
          detail: {
            tool: "issue_entity_files_download_token"
          }
        }
      ],
      stateHash: "e15273653598a3c2acea7545b0752603bbd1e826754532c64b77a4e348359b65",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.update-field": {
      effects: [
        {
          operation: "affinity.update_field",
          account: "personal",
          target: "Personal Field Action Updated",
          detail: {
            tool: "update_field"
          }
        }
      ],
      stateHash: "011745e5e8120b7e36a182f298c52eecdbf3c885ad9e3ed4e64d495add15c347",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.apply-suggested-field-updates": {
      effects: [
        {
          operation: "affinity.apply_suggested_field_updates",
          account: "personal",
          target: "55555555-5555-4555-8555-555555555555",
          detail: {
            tool: "apply_suggested_field_updates"
          }
        }
      ],
      stateHash: "30d1adc133a18938998181e31ca07f8d1ab86a737b1ece2529b39706a9b7a80a",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.dismiss-suggested-field-updates": {
      effects: [
        {
          operation: "affinity.dismiss_suggested_field_updates",
          account: "personal",
          target: "77777777-7777-4777-8777-777777777777",
          detail: {
            tool: "dismiss_suggested_field_updates"
          }
        }
      ],
      stateHash: "1949e8539dacb15c2f3355c740263550aad4fb4cc643e245fb806eaaa72a1735",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.suggest-field-updates": {
      effects: [
        {
          operation: "affinity.suggest_field_updates",
          account: "personal",
          target: "https://example.test/personal-note-action",
          detail: {
            tool: "suggest_field_updates"
          }
        }
      ],
      stateHash: "a719c41efbbc3f3f257a7cb045faf5f5374300a09e8ab37c6b55573eacfdbaea",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "affinity.delete-field": {
      effects: [
        {
          operation: "affinity.delete_field",
          account: "personal",
          target: "Personal Field Delete Action",
          detail: {
            tool: "delete_field"
          }
        }
      ],
      stateHash: "fc5c09f9be0587e33570d9f1a037de1de889706d5d2df4e8f1503018a8379aa6",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:apply_suggested_field_updates": {
      effects: [
        {
          operation: "affinity.apply_suggested_field_updates",
          account: "personal",
          target: "66666666-6666-4666-8666-666666666666",
          detail: {
            tool: "apply_suggested_field_updates"
          }
        }
      ],
      stateHash: "d38bd7893c332578fe0e4d6b964c871a10d081e145a269b3312bb2b5d3b1f40f",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:create_company": {
      effects: [
        {
          operation: "affinity.create_company",
          account: "personal",
          target: "personal-created-company-raw.example.test",
          detail: {
            tool: "create_company"
          }
        }
      ],
      stateHash: "accf6ef3aee97187fbadd52cc387a4a3168099fdd88e1d0307959da887abd839",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:create_field": {
      effects: [
        {
          operation: "affinity.create_field",
          account: "personal",
          target: "Personal Created Field Raw",
          detail: {
            tool: "create_field"
          }
        }
      ],
      stateHash: "2b5b37e347d94c6c367477a9ed2a57cf4c1466684a0d87eb4ab9a51e09c156bb",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:create_interaction": {
      effects: [
        {
          operation: "affinity.create_interaction",
          account: "personal",
          target: "Personal Interaction Raw",
          detail: {
            tool: "create_interaction"
          }
        }
      ],
      stateHash: "45e168628bbf9a0a7dd3967a913da55f2b4e6ba8ebc7785ac455bb1060f4950d",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:create_list": {
      effects: [
        {
          operation: "affinity.create_list",
          account: "personal",
          target: "Personal Created List Raw",
          detail: {
            tool: "create_list"
          }
        }
      ],
      stateHash: "a25e36908873eca7aa0f3502a4c53b838f26354e646ff5e74f7d2bf80c2a91a6",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:create_list_entry": {
      effects: [
        {
          operation: "affinity.create_list_entry",
          account: "personal",
          target: "fixture-personal-entry-raw.example.test",
          detail: {
            tool: "create_list_entry"
          }
        }
      ],
      stateHash: "104649830710a880d6abfc410b0ae0ba386bac3e156fb8a4918ac4a18c8266a7",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:create_list_field_dropdown_option": {
      effects: [
        {
          operation: "affinity.create_list_field_dropdown_option",
          account: "personal",
          target: "Personal Stage Created Raw",
          detail: {
            tool: "create_list_field_dropdown_option"
          }
        }
      ],
      stateHash: "6491be2ae86aacbf8a0820f9a1cacea22ccfb5627972df87d1c4c93eeecdc5d7",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:create_note": {
      effects: [
        {
          operation: "affinity.create_note",
          account: "personal",
          target: "Personal Created Note Raw",
          detail: {
            tool: "create_note"
          }
        }
      ],
      stateHash: "c00477825aada75f68904cbae906ea4b9777b57be940ac891ab4fc2244a25397",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:create_opportunity": {
      effects: [
        {
          operation: "affinity.create_opportunity",
          account: "personal",
          target: "Personal Created Opportunity Raw",
          detail: {
            tool: "create_opportunity"
          }
        }
      ],
      stateHash: "9bd28c16a0bb981b6a92b78be4e41ef79acc67045b3d20b82b8fdb67f251ced1",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:create_person": {
      effects: [
        {
          operation: "affinity.create_person",
          account: "personal",
          target: "personal.created.person.raw@example.test",
          detail: {
            tool: "create_person"
          }
        }
      ],
      stateHash: "b179eb5685a12f8acc36935881088b301b7eaf61abbbd0180a9159ca040020bd",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:create_reminder": {
      effects: [
        {
          operation: "affinity.create_reminder",
          account: "personal",
          target: "fixture-personal-reminder-raw.example.test",
          detail: {
            tool: "create_reminder"
          }
        }
      ],
      stateHash: "f302ba888846c30b54badc11140aa02b54bec33f55b27d6737395252d8cfc4ba",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:delete_company": {
      effects: [
        {
          operation: "affinity.delete_company",
          account: "personal",
          target: "fixture-personal-delete-raw.example.test",
          detail: {
            tool: "delete_company"
          }
        }
      ],
      stateHash: "25fc58aa7f170b27727ebc86761f8a961ef0ae0ea8fc6bf366b1d96ab081f162",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:delete_field": {
      effects: [
        {
          operation: "affinity.delete_field",
          account: "personal",
          target: "Personal Field Delete Raw",
          detail: {
            tool: "delete_field"
          }
        }
      ],
      stateHash: "8740a0bb9635538b721c44e841f2f70ca668d0e345fd4b00271b6bd87f111c7c",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:delete_list_entries": {
      effects: [
        {
          operation: "affinity.delete_list_entries",
          account: "personal",
          target: "Personal Entry Delete Raw",
          detail: {
            tool: "delete_list_entries"
          }
        }
      ],
      stateHash: "7b4bbf24edac9ba9fd1903c787a2ed0c254b4189c08df5a3b6458a8b2c0d6a17",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:delete_list_field_dropdown_option": {
      effects: [
        {
          operation: "affinity.delete_list_field_dropdown_option",
          account: "personal",
          target: "Personal Stage Delete Raw",
          detail: {
            tool: "delete_list_field_dropdown_option"
          }
        }
      ],
      stateHash: "c3404439e3185fd6612789de5505c1f08ab3b29e22e7f096d8feb0250a42f2a2",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:delete_note": {
      effects: [
        {
          operation: "affinity.delete_note",
          account: "personal",
          target: "Personal Note Delete Raw",
          detail: {
            tool: "delete_note"
          }
        }
      ],
      stateHash: "ecfa911586ecf152790ad48851b9bdf834e1843e7b609c5d3528098d9c73cdd1",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:delete_opportunity": {
      effects: [
        {
          operation: "affinity.delete_opportunity",
          account: "personal",
          target: "Personal Opportunity Delete Raw",
          detail: {
            tool: "delete_opportunity"
          }
        }
      ],
      stateHash: "5a47c0944fd898d3b493e93c5131e21b83ef3ba53adb76976694fb871475a643",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:delete_person": {
      effects: [
        {
          operation: "affinity.delete_person",
          account: "personal",
          target: "personal.delete.raw@example.test",
          detail: {
            tool: "delete_person"
          }
        }
      ],
      stateHash: "3473ab08ef7f08cf8b20d2358900550d9ec48931c6cd0d713787ecd57b65dbca",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:delete_reminder": {
      effects: [
        {
          operation: "affinity.delete_reminder",
          account: "personal",
          target: "Personal Reminder Delete Raw",
          detail: {
            tool: "delete_reminder"
          }
        }
      ],
      stateHash: "0ea4796665b7e0df5a999909b84d5df327374aac4028c854cc269e1e5447fe23",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:dismiss_suggested_field_updates": {
      effects: [
        {
          operation: "affinity.dismiss_suggested_field_updates",
          account: "personal",
          target: "88888888-8888-4888-8888-888888888888",
          detail: {
            tool: "dismiss_suggested_field_updates"
          }
        }
      ],
      stateHash: "a0b23fd04fd8197fa208dfe59eebb47929323154eb88c1a8ec129885757a21a5",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:issue_entity_files_download_token": {
      effects: [
        {
          operation: "affinity.issue_entity_files_download_token",
          account: "personal",
          target: "download",
          detail: {
            tool: "issue_entity_files_download_token"
          }
        }
      ],
      stateHash: "4110d3ae4eb068b68cdfad43030590ade16983d7966fb265ad1de52a506fa47e",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:issue_entity_files_upload_token": {
      effects: [
        {
          operation: "affinity.issue_entity_files_upload_token",
          account: "personal",
          target: "personal-upload-raw.txt",
          detail: {
            tool: "issue_entity_files_upload_token"
          }
        }
      ],
      stateHash: "46d5b87f97789489b56da2de9658f4187a4fbfbef11e48b5d96486ae72e14aa9",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:merge_companies": {
      effects: [
        {
          operation: "affinity.merge_companies",
          account: "personal",
          target: "fixture-personal-merge-raw-duplicate.example.test",
          detail: {
            tool: "merge_companies"
          }
        }
      ],
      stateHash: "3a51a1f8c3b97003fcc84f810c3c462333b2a6f4a6fd0d5b3e72ce017f40aee4",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:merge_persons": {
      effects: [
        {
          operation: "affinity.merge_persons",
          account: "personal",
          target: "personal.merge.raw.duplicate@example.test",
          detail: {
            tool: "merge_persons"
          }
        }
      ],
      stateHash: "aacafb2674239b64d2241d8e903580212c258c335f58a27e9691d8a8bffdbd93",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:send_feedback": {
      effects: [
        {
          operation: "affinity.send_feedback",
          account: "personal",
          target: "Personal Feedback Raw",
          detail: {
            tool: "send_feedback"
          }
        }
      ],
      stateHash: "35caa45d402f35c6ea6b1ed7e2e4aedafe296515d7c16e5eb0d4e32a46739888",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:suggest_field_updates": {
      effects: [
        {
          operation: "affinity.suggest_field_updates",
          account: "personal",
          target: "https://example.test/personal-note-raw",
          detail: {
            tool: "suggest_field_updates"
          }
        }
      ],
      stateHash: "ad1c90291b0e8caaf369777340ef1dfa27d3be14f35d1a38fdb1401a9949304c",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:update_company": {
      effects: [
        {
          operation: "affinity.update_company",
          account: "personal",
          target: "personal-company-raw-updated.example.test",
          detail: {
            tool: "update_company"
          }
        }
      ],
      stateHash: "800aae2e3a40619ec7e567731aec6d18d3715aa80ba523113a437fcc2a184c6e",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:update_field": {
      effects: [
        {
          operation: "affinity.update_field",
          account: "personal",
          target: "Personal Field Raw Updated",
          detail: {
            tool: "update_field"
          }
        }
      ],
      stateHash: "c37b21e1aaaaef4d7b82a730079acd1f8b06e2649bbded84d0d75109073e8e97",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:update_list_field_dropdown_option": {
      effects: [
        {
          operation: "affinity.update_list_field_dropdown_option",
          account: "personal",
          target: "Personal Stage Two Updated Raw",
          detail: {
            tool: "update_list_field_dropdown_option"
          }
        }
      ],
      stateHash: "aa5098d2b0ec9f6b2c35ab4d207b5ec45b512bf84a31bcb5aff9cbeecfd07643",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:update_note": {
      effects: [
        {
          operation: "affinity.update_note",
          account: "personal",
          target: "Personal Note Raw Updated",
          detail: {
            tool: "update_note"
          }
        }
      ],
      stateHash: "80ae3fdca3c763eec488cec4487b7a0cd7875b5a6965f750bd87c6e7b95c8c1e",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:update_opportunity": {
      effects: [
        {
          operation: "affinity.update_opportunity",
          account: "personal",
          target: "Personal Opportunity Raw Updated",
          detail: {
            tool: "update_opportunity"
          }
        }
      ],
      stateHash: "053cba6e0b527c49a1dc4b3051578d30897ce8429ba9ff93ce0df07d02b5ec9a",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:update_person": {
      effects: [
        {
          operation: "affinity.update_person",
          account: "personal",
          target: "personal.person.raw@example.test",
          detail: {
            tool: "update_person"
          }
        }
      ],
      stateHash: "8de5eb6de240596a27d4fb8fcfc0f296fc2def0e7233220297303d001e292e31",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:update_reminder": {
      effects: [
        {
          operation: "affinity.update_reminder",
          account: "personal",
          target: "Personal Reminder Raw Updated",
          detail: {
            tool: "update_reminder"
          }
        }
      ],
      stateHash: "fbc4fc203c84c206a2c8df58d2eba00efa9245bdb52fda9d483636e2f963ec68",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:upsert_entity_field_values": {
      effects: [
        {
          operation: "affinity.upsert_entity_field_values",
          account: "personal",
          target: "Personal Raw Field Value",
          detail: {
            tool: "upsert_entity_field_values"
          }
        }
      ],
      stateHash: "f874ce64b1031bd5d59ba13913926fcc4c57575f939be312a1c8cadd7fe5ca86",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    },
    "mcp:upsert_list_entry_field_values": {
      effects: [
        {
          operation: "affinity.upsert_list_entry_field_values",
          account: "personal",
          target: "Personal Entry Raw Updated",
          detail: {
            tool: "upsert_list_entry_field_values"
          }
        }
      ],
      stateHash: "6fb1c30a4896d3cc7e85612c386ce9296cda9c85d6fa4603d40bd5d3003f5c6d",
      workHash: "2eea997102b4679d63495147a09d2ed7b970e009a1605caaf54cc3d412728058"
    }
  }
})
