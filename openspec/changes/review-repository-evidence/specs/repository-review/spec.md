## ADDED Requirements

### Requirement: Evidence identifies a material discrepancy

The review SHALL distinguish the observed or inferred behavior, the conditions under which it matters, the affected user or engineering outcome and the repository evidence. The scope is the reviewed commit, not the state of a hosted deployment.

#### Scenario: Behavior differs from the retained implementation

- **WHEN** an older screen or service supports a behavior absent from the mounted app
- **THEN** the record distinguishes reachability from underlying capability, as in P01, P02, P22, S24 and A06

#### Scenario: A failure requires an uncommon state

- **WHEN** a finding depends on ordering, input shape, device behavior or a failing dependency
- **THEN** the record identifies the condition and distinguishes the possible consequence from a reproduced incident, as in P08, S17–S21 and S25

### Requirement: Verification claims are bounded

The review SHALL identify the checks performed, their actual results and the boundaries not exercised. Independent evidence about the same area MUST remain distinguishable when outcomes differ.

#### Scenario: Green checks coexist with a discrepancy

- **WHEN** a theme matrix, simulation model, schema validator or release guard passes but covers a different contract from the product behavior in question
- **THEN** both the passing result and its coverage boundary remain visible, as in S04, S09, A03 and A11

#### Scenario: Test collection fails

- **WHEN** individual tests pass but another suite aborts during import
- **THEN** the review reports the failed run separately from the successful assertion count, as in A02

### Requirement: Findings remain independent of solution design

The review SHALL contain no implementation decision, product change, prescribed remediation, execution backlog or release authorization.

#### Scenario: A retained capability conflicts with a current surface

- **WHEN** source, prior requirements, active plans and current behavior disagree
- **THEN** the record documents the discrepancy and consequences without deciding which implementation or policy will supersede another
