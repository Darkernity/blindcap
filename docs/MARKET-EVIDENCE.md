# Payment controls on Stellar

The Stellar Community Fund’s Audit Bank distinguishes pre-approved audit firms from the firm selected for a particular job (E2). Stellar’s delegation guide describes an allowance that limits an agent’s draw without specifying the destinations it may pay (E15). These are separate decisions in BlindCap’s illustrative purchase.

These **17 first-party sources**, checked on 29 December 2026, document individual rules, examples and design options. Each entry gives the supported claim in **bold** and explains its limits. The original identifiers are preserved, with a gap for an excluded governance source. These materials do not establish buyer demand for BlindCap or a commitment to adopt it. There was no procurement pilot and no merchant took part.

## Grants and vendor selection

### E1 · Pausing award payments for a compliance review

The Stellar Development Foundation (SDF) may ask a Stellar Community Fund (SCF) award recipient to repeat due diligence. Once the request is delivered, outstanding and future payments stop until the recipient completes the review to SDF’s satisfaction.

[SCF · Official Rules for Submissions](https://stellar.gitbook.io/scf-handbook/scf-awards/official-rules-for-submissions#id-1.-participant-eligibility) · Section 1.4, *Ongoing Compliance and Re-verification*

> Upon delivery of a re-verification request, all outstanding and future Award payments shall be suspended

**Continuing eligibility can affect payments after an award is granted.** The rule concerns award administration and specifies no token revocation mechanism.

### E2 · Selecting an auditor for a particular project

SDF funds eligible projects’ security audits under stage-specific cost-sharing rules. A project may owe SDF a co-payment. After a project passes its readiness review, SDF obtains quotes from pre-approved firms and decides which firm to assign.

[SCF · Audit Bank rules](https://stellar.gitbook.io/scf-handbook/supporting-programs/audit-bank/official-rules#phase-3-audit-scheduling) · *Phase 3*, and *General Rules*, item 4, read with *Audit Co-Payment System*

> Multiple quotes from pre-approved audit firms will be gathered based on the project's scope and complexity.

> SDF retains sole discretion over audit firm assignment

**Eligibility for the vendor pool and selection for an engagement are separate decisions.** The rules describe a security review of the project and specify no wallet-level restriction on payments to firms.

## Organizational payments and privacy

### E3 · Preparing and tracing a batch of payments

An organization using the Stellar Disbursement Platform (SDP) can upload a list of recipients for a batch. The product page lists payments to vendors, employees and cash assistance recipients. Operators can export transaction details for accounting.

[Stellar · Stellar Disbursement Platform](https://stellar.org/products-and-tools/disbursement-platform) · *Bulk payments* and *Track payments in real time*

> by simply uploading a list of receivers to the platform.

> with every payment recorded on the Stellar blockchain

**SDP supports selecting recipients for a batch and tracing payments on the ledger.** Its batch limit counts payments and says nothing about a delegated spending budget.

### E4 · Assigning permission to send a disbursement

An organization can control which staff and integrations can use the accounts that fund payouts to receivers. Staff cannot hold both the Initiator and Approver roles. A Financial Controller can create and submit disbursements. Administrators can enable a two-user approval flow and can restrict an API key to particular funding accounts.

[Stellar · SDP Admin Guide, Security](https://developers.stellar.org/docs/platforms/stellar-disbursement-platform/admin-guide/security#recommended-configuration) · *Recommended Configuration* and *API Key Permissions*

> Enable the approval flow on the organization page to require two users

> an API key can be restricted to acting on specific distribution accounts

**SDP offers configurable approvals and funding-account restrictions.** Its guidance to keep a limited hot-wallet balance is an operating recommendation.

### E5 · SDF’s own payments and reporting

SDF reports using Stellar where feasible for payments to grantees, vendors, business partners and employees. It also describes quarterly reporting on its use of XLM.

[SDF · Mandate](https://stellar.org/foundation/mandate) · *SDF development* and *Current allocation of assets*

> to pay grantees, vendors, business partners and employees as well as manage treasury.

> SDF publishes a quarterly report

**SDF describes its own vendor payments and treasury reporting.** The page does not specify an allowlist for a delegated budget or trace each vendor payment to a funding account.

### E6 · Supplier pricing and selective disclosure

Stellar describes a business paying a supplier without publicly exposing commercial terms. Depending on the implementation and configuration, account screening and an auditor’s view key may be available. The page cautions that some components are in preview and pending audit.

[Stellar · Privacy](https://stellar.org/privacy) · *B2B payments*, the compliance FAQ and the closing disclaimer

> Pay suppliers and get paid without exposing your pricing or volumes.

> Depending on the solution, accounts can be screened against allow-lists

**Supplier privacy is a published use case.** The page leaves control selection to the deployer and makes no claim about enforcement for a particular buyer and agent.

## Community funding and treasury governance

### E7 · Sending a public goods award to a confirmed address

The SCF Public Goods Award rules describe a soft launch with Testnet snapshot voting. After vote approval and eligibility checks, SDF sends the first installment manually to the project’s approved address after confirming a test transaction. A later installment depends on review of prior commitments.

[SCF · Public Goods Award rules](https://stellar.gitbook.io/scf-handbook/supporting-programs/public-goods-award/official-rules#id-6-or-award-distribution-tranche-1-50) · *Award Distribution – Tranche 1*, read with *Roll-Out Timeline* and *Award Distribution – Tranche 2*

> Payment is sent manually to the whitelisted Stellar address provided by the project team following successful test transaction confirmation.

**This program specifies a destination check for a manual payment.** The rules describe an onchain treasury as a possible future phase. The Testnet label describes voting and does not identify the network used for the manual payout.

The DAO governance pages reviewed did not establish a separate treasury rule for delegated payments to vendors.

## Milestones, claims and escrow

### E9 · Releasing a Build Award in stages

SCF pays the project on acceptance and ties the next three payments to completion of deliverables. Reviewers assess the work. For the Integration Track, the final release also depends on a committed onchain metric. The handbook converts the award’s dollar value to XLM at the price on the scheduled payment date.

[SCF · Budget & Deliverable Guidelines](https://stellar.gitbook.io/scf-handbook/scf-awards/build-award/budget-and-deliverable-guidelines#how-tranche-payments-work) · *Key Requirements* and *How Tranche Payments Work*, with the *Integration Track* condition and *Disclaimer*

> Awards are capped at $150,000 worth of XLM.

> You’ll receive your first payment upon award acceptance. The following 3 are tied to deliverable completion.

**A project budget can have a ceiling and separate release conditions.** Reviewing delivery is a distinct task from checking a payment address.

### E10 · Deciding who can claim a balance

A sender creates a balance for specified claimant accounts. The claiming account must match an entry and meet its condition. The sender can allow a claim at any time or specify a time condition. Non-native assets also have trustline and limit requirements.

[Stellar · Claimable balances](https://developers.stellar.org/docs/build/guides/transactions/claimable-balances#claim-claimable-balance) · *Claim Claimable Balance*, with *Additional parameters* and *Example*

> If a match on the claimant is found, and the ClaimPredicate evaluates to true, then the ClaimableBalanceEntry can be claimed.

**A sender can specify who may claim a particular balance and when.** The balance ID lets an operator locate the ledger entry. A claim condition does not set a budget for later purchases.

### E11 · Assigning escrow roles by milestone

In Trustless Work’s multi-receiver example, a sponsor or treasury funds an escrow. An approver validates the milestone, a release signer triggers payment, and the receiver can vary by milestone. The provider describes indexing deposits into the escrow. A dispute resolver can redirect funds in a dispute.

[Trustless Work · Roles in Trustless Work](https://docs.trustlesswork.com/trustless-work/introduction/technology-overview/roles-in-trustless-work#id-3.-release-signer) · *Release Signer* and *Role Mapping By Use Case* under *Payouts*

> In simple flows, the same address may be both Approver and Release Signer.

> Different receiver per milestone

**The escrow design allows different recipients by milestone and permits one address to hold multiple roles.** This is a configuration example from the provider.

## Agents and programmable payments

### E12 · Paying for access to a service

SDF’s x402 announcement describes software authorizing payment to a service provider. It gives examples of paid resources and discusses spending and approval rules that developers can implement with Soroban. At publication, the announcement described the x402-MCP server as work in progress.

[Stellar · x402 on Stellar](https://stellar.org/blog/foundation-news/x402-on-stellar) · *What x402 is* and *Why Stellar*, read with *What's ahead*

> a data API, a compute job, a content resource

> enables programmable payment policies — spending limits, approval rules, compliance controls.

**The announcement describes compute as a possible purchase and programmable limits as a capability.** It gives no evidence of a buyer using that combination for procurement.

### E13 · Checking a seller’s requested destination

An agent acting for a buyer can discover a paid endpoint through a seller listing. Stellar advises checking the payment terms before paying. Its sample uses `spendControls` to cap a single payment at signing. The signed transfer binds the chosen recipient, asset and amount.

[Stellar · x402 Seller and Agent Guide](https://developers.stellar.org/docs/build/agentic-payments/x402/seller-and-agent-guide#build-an-agent-that-discovers-and-pays) · *Build an agent that discovers and pays* and *What the payer signs*

> Check the price, network, and payTo before paying.

> Changing the recipient, the amount, or the asset invalidates the signature.

**Selecting the right recipient before signing and preventing changes to a signed payment are separate checks.** The guide recommends a `payTo` check beyond the sample’s price and network filters.

### E14 · Verifying an API payment after settlement

In Stellar’s x402 walkthrough, the buyer’s agent pays the API seller. The guide tells the operator to compare the transfer event with the original payment request. Successful invocation alone does not identify the recipient or amount.

[Stellar · Pay for APIs with x402](https://developers.stellar.org/docs/tools/cli/agent-cli/guides/pay-for-apis-x402#steps) · *Steps*, step 7

> The transfer event names the payer, the recipient, the asset, and the amount as an i128.

**The operator can reconcile this example’s transfer with the requested payment.** This observation applies to the illustrated token transfer and says nothing about the fields in a confidential transfer event.

### E15 · Limiting what an agent can draw

An owner gives an agent an allowance on one token. The agent can draw from the owner’s account to pay a destination. The network enforces the cap and ledger deadline. The owner can read back the allowance.

[Stellar · Delegate spending](https://developers.stellar.org/docs/tools/cli/agent-cli/guides/delegate-spending#what-this-does-not-give-you) · Opening paragraph, *Pattern 2* and *What this does not give you*

> with a cap and a deadline the network enforces

> no allow-list of destinations the spender can pay out to

**This allowance caps the spender’s draw without specifying a list of destinations.** Other asset rules still apply to the recipient.

### E16 · Reviewing an agent’s treasury allowance

The Stellar CLI guide describes a treasury granting an agent authority to pay a destination. Its Mainnet Treasury example recommends a short expiry and periodic checks of the remaining allowance. The guide also describes workflow controls such as separate keys and staged review.

[Stellar · Authority & Security Model](https://developers.stellar.org/docs/tools/cli/agent-cli/reference/authority-model#recommended-security-architecture-matrix) · *Recommended Security Architecture Matrix*, Mainnet Treasury row

> Short allowance expiry (stellar token approve) + periodic auditing (stellar token allowance)

**The matrix recommends checking the agent’s remaining allowance.** It does not describe that check as a review of payment destinations.

### E17 · Applying destination rules at a contract account

A contract account can limit outflows and check the destinations or contracts a signer may call. The guide puts these checks in `__check_auth` or a helper and advises checking every call covered by the signature. It recommends keeping any required rejection record offchain because failed calls discard events.

[Stellar · Advanced contract account patterns](https://developers.stellar.org/docs/build/guides/contract-accounts/advanced-patterns#allow-lists) · *Allow lists* and *Spend limits*

> Keep allowed destination addresses or contract IDs in storage.

> if you need a record of rejections, keep it off chain

**Developers can implement payment limits and destination checks at the account level.** The guide presents them as optional account designs.

### E18 · Auditing a confidential allowance

OpenZeppelin describes an owner setting aside a capped, expiring allowance for a spender who can pay a recipient. Expiry stops further draws. Revocation returns the remainder. The guide also describes an administrative revocation path for a frozen account in deployments with the compliance extension.

[OpenZeppelin · Spenders](https://docs.openzeppelin.com/stellar-contracts/tokens/confidential/spenders#auditing-and-disclosure) · *Auditing and Disclosure*, with *Lifecycle* and *Revoking a Spender*

> The owner's auditor sees the escrowed amount at set_spender, and the amount and remaining allowance on every spender transfer.

**This upstream design combines escrowed delegation with owner-side audit visibility.** The page does not establish the scope of every compliance policy or the behavior of a project that extends the token.

## Scope of the search

The review excluded project pitches, token allocation schedules, secondary reporting and forecasts. A published design documents an option. An operating rule describes the program that issued it. Neither establishes how often a control is used, a willingness to pay for it, or the effectiveness of BlindCap in procurement.
