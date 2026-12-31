# SAP SD Training Course — Lesson 4
## SAP SD Master Data in SAP S/4HANA
Environment: SAP S/4HANA On-Premise / Private Cloud

### Learning outcomes
- Distinguish master data, transaction data and configuration.
- Understand the Business Partner approach for customer maintenance in S/4HANA.
- Identify customer, material, customer-material and pricing master data.
- Understand partner functions, customer roles and sales-area data.
- Recognize common master-data errors and troubleshoot them.

### 1. Master data
Master data is relatively stable information reused by business processes, such as customers, products and prices. Transaction data records individual events such as sales orders, deliveries, goods issues and invoices. Configuration defines how the system behaves.
Example: a customer BP and material master are master data; a sales order is transaction data; sales document type and partner-determination rules are configuration.
Why it matters: incomplete master data can cause order-entry errors, wrong prices or taxes, delivery blocks and incorrect billing.

### 2. Business Partner (BP) in S/4HANA
BP is the central object used to maintain business entities such as customers and suppliers. For customer processing, extend the BP with the required customer roles and organizational data. Customer-Vendor Integration (CVI) connects BP with the underlying customer/supplier structures.
- General BP data: shared identity, address and contact information.
- Customer financial role: company-code-specific accounting data.
- Customer sales role: sales-area-specific data.
- Main application / transaction: BP.
- Typical configuration path: SPRO → Cross-Application Components → SAP Business Partner → Business Partner → Basic Settings → Number Ranges and Groupings.
Important: BP number and customer account number may match under some number-range designs, but are not automatically identical. Check BP grouping, number ranges and CVI mapping.
Common risks: wrong grouping, number-range assignment, missing customer role, incomplete CVI mapping or incorrect account-group assignment.

### 3. Customer master data views
Customer information is maintained at different organizational levels:
- General BP data: name, address, country, language and communication details.
- Company-code data: accounting and finance details for the relevant company code.
- Sales-area data: sales organization, distribution channel and division-specific sales information.
A BP existing in SAP does not automatically mean it is extended to every company code or sales area.

### 4. Partner functions
Partner functions identify the role each business partner plays in a sales transaction:
- SP — Sold-to party: places the order.
- SH — Ship-to party: receives the goods.
- BP — Bill-to party: receives the invoice.
- PY — Payer: responsible for payment.
These roles can be performed by the same customer or by different customers, depending on the business arrangement. Incorrect partner data can send goods or invoices to the wrong party or direct receivables to the wrong payer.
Configuration reference: SPRO → Sales and Distribution → Basic Functions → Partner Determination. Exact subnode depends on the partner object and procedure.

### 5. Material master data for SD
The material master is the central record describing a product or service. SD-relevant fields can include description, base unit, sales unit, delivering plant, item category group, tax classification, loading group and transportation group.
Common application / classic transaction references: MM01 create, MM02 change, MM03 display, where enabled. Fiori material apps may be preferred in some S/4HANA landscapes.
Views to consider: Basic Data, Sales: Sales Org. 1, Sales: Sales Org. 2, Sales: General/Plant Data and other logistics views required by the process.
Project note: four material masters were previously reported as created. This does not prove they are SD-ready. Verify relevant sales views for the intended sales organization/distribution channel and a valid delivering plant.
Common errors: missing sales-area extension, sales unit, item category group, tax classification or plant data.

### 6. Customer-material information record
Stores customer-specific information about a material. It can map the customer's product number to the company's material number and may hold customer-specific descriptions or delivery details.
Example: company material MI-100 is called CUST-PUMP-7 by a customer. The record can map the customer's reference to the company's material.
Classic transaction references: VD51 create, VD52 change, VD53 display, where available. Optional for many processes; create only when required.

### 7. Pricing master data: condition records
A condition record stores a commercial value for a condition type and key combination, such as a customer/material price.
- Condition type: pricing element such as base price, discount, freight or surcharge.
- Condition table: defines key fields used to find a record.
- Access sequence: defines the search order for condition tables.
- Pricing procedure: combines condition types and calculation rules.
These are introduced as concepts; detailed pricing configuration is covered in the pricing lesson.
Classic transaction references: VK11 create, VK12 change, VK13 display, where supported.
Do not confuse pricing configuration (condition type, access sequence, pricing procedure) with pricing master data (maintained customer/material price or discount).

### 8. Customer hierarchy and optional data
A customer hierarchy represents relationships such as parent organization and regional branches. It can support pricing, reporting and sales responsibility. Other optional SD master data includes customer-material records, hierarchy, texts and condition records. Not every implementation needs every object.

### Mukund Industries practical verification
Display BP 1003576 and inspect general data, customer roles, company-code data and MUK1 / MO / MG sales-area data. Display one of the four reported materials and inspect SD-relevant views. Do not change values during this exercise.
Record object number/description; role or view; organizational level; important values; screen evidence/message; status (Confirmed / Not found / Needs investigation).

### Verification checklist
- BP exists and general data is correct.
- Required customer BP roles are present.
- Customer company-code data exists for the intended company code.
- Customer sales-area data exists for MUK1 / MO / MG.
- Partner functions SP, SH, BP and PY are checked.
- Customer blocks and deletion indicators are reviewed.
- Relevant materials have required sales views and valid plant data.
- Sales unit, item category group, tax classification and loading group are reviewed as applicable.
- Customer-material record exists if required.
- Pricing condition records are valid for the test scenario.
- A controlled test order proposes the intended customer, partners, material, plant and price.

### Viva / revision questions
1. What is master data and how is it different from transaction data?
2. Why is BP central to customer maintenance in S/4HANA?
3. What is CVI?
4. Difference between general BP data, company-code data and sales-area data?
5. What are the four core customer partner functions?
6. Can sold-to and ship-to parties be different?
7. Name five SD-relevant material fields or views.
8. What is a customer-material information record?
9. What is a condition record?
10. How would you investigate a missing price in a sales order?
11. Why does a BP existing in SAP not guarantee it can be used in every sales area?

**Completion record:** First-attempt accuracy is not yet measured. No configuration step is marked complete by this lesson. Verify all values in the live training system.
