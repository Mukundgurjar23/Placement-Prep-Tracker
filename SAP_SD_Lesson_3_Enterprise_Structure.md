# SAP SD Training Course — Lesson 3
## Enterprise Structure in SAP S/4HANA
Environment: SAP S/4HANA On-Premise / Private Cloud

### Learning outcomes
- Explain why SAP represents a business through organizational units.
- Distinguish company code, sales organization, distribution channel, division, sales area, plant, storage location and shipping point.
- Understand assignments connecting SD with FI, MM and logistics.
- Review Mukund Industries project identifiers and verify them in the live system.

### 1. Enterprise structure
Enterprise structure is the SAP map of the company's legal entities, sales responsibilities, product lines, plants, stock locations and dispatch responsibilities. It determines where sales documents belong, which plant supplies goods, which shipping point processes deliveries and which company code receives financial postings.

### 2. Company code
The smallest SAP organizational unit for which a complete set of financial accounts can be maintained. It usually represents a legally independent company or accounting entity. In SD, the sales organization is assigned to a company code and billing can create FI postings for it.
- Project reference: MUK1 has appeared as a company-code identifier in project notes. Verify its actual definition and assignments in SAP; do not infer them from a customer record.
- Common navigation: SPRO → Enterprise Structure → Definition → Financial Accounting → Define, copy, delete, check company code.
- Classic T-code: OX02 (availability depends on release and authorization).
- Check country, currency, chart of accounts and fiscal-year design before any setup/change.

### 3. Sales organization
The organizational unit responsible for selling and distributing products or services. It is a commercial responsibility area, not necessarily a physical office. Sales orders, pricing conditions and sales reporting are organized around it.
- Project reference: MUK1 has been recorded as the project sales organization. Verify its definition and company-code assignment in SAP.

### 4. Distribution channel
The route or method through which products or services reach customers, such as wholesale, retail or online. A sales organization can work with one or more distribution channels. Verify the project code MO and its description in SAP.

### 5. Division
A product or business-line grouping used to structure sales. Verify project code MG and its description in SAP.

### 6. Sales area
A sales area is the combination of sales organization + distribution channel + division. It is the key organizational combination used for sales processing and customer sales-area data.
- Project combination recorded: MUK1 / MO / MG. Confirm that this exact combination is defined and selectable in the live system.

### 7. Plant
A location where materials are produced, procured, stored or supplied. A delivering plant is relevant to sales order fulfilment and availability checks. Verify the plant and its assignments rather than assuming it from a material record.

### 8. Storage location
A subdivision of a plant used to manage stock. It is below the plant in the organizational hierarchy and is not the same as a plant.

### 9. Shipping point
The organizational unit responsible for processing outbound deliveries and shipments. Shipping-point determination commonly depends on the shipping conditions, loading group and delivering plant. Confirm the configured determination in the system.

### 10. Key assignments to verify
- Sales organization → company code.
- Sales organization + distribution channel → plant assignment.
- Plant → shipping point determination/assignment as configured.
- Sales area → customer sales-area data.
- Plant and storage location → stock and logistics organization.

### Mukund Industries verification checklist
For MUK1, MO and MG, record the exact code and description shown on screen. Check the company code assigned to MUK1, the plant assigned for the relevant sales organization/distribution channel and the shipping point relevant to that plant. Do not change configuration during this verification exercise.

### Common navigation references
Use SPRO / IMG search and the activity description. Classic transaction references in the lesson are navigation aids, not guarantees that every code is enabled in every S/4HANA release. Menu wording and authorization vary.

### Viva / revision questions
1. What is enterprise structure in SAP?
2. Why is a company code important for SD billing?
3. Difference between sales organization and sales office?
4. Which three elements form a sales area?
5. Can one sales organization use multiple distribution channels?
6. Difference between plant and storage location?
7. What is the role of a shipping point?
8. Which inputs commonly influence shipping-point determination?
9. Why must a sales organization be assigned to a company code?
10. What would you check if MUK1 / MO / MG cannot be selected in a sales order?

### Practical assignment
Display the organizational units and record the exact descriptions for MUK1, MO and MG. Identify the company code assigned to MUK1, the relevant plant assignment and shipping point.
Record: organizational unit code/description; SPRO path or T-code; assignment checked; screen result/message; status (Confirmed / Not found / Needs investigation).

**Completion record:** First-attempt accuracy is not yet measured. No configuration step is marked complete by this lesson. Confirm only after live-system evidence.
