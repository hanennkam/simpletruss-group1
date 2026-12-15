// TODO (Backend A): ticket business logic lives here.
//  - validate title/description (400 VALIDATION_ERROR)
//  - status transition rule (400 INVALID_TRANSITION), see docs/api-contract.md
//  - call the AI classifier on create; if it fails, still save the ticket with the fallback result
export {};
