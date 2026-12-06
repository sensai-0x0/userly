# Four research phases
```python
def phase1(context):
    brief = draft_brief(context.goals, constraints, unknowns)
    questions = rank_by_decision_impact(derive_research_questions(brief))
    return review_and_checkpoint(brief, questions)

def phase2(brief):
    segments = hypothesise_behavioural_segments(brief)
    personas = label_as_hypotheses(segments)
    instrument = select_question_bank_items(brief.questions)
    validate_constructs_wording_sampling_and_accessibility(instrument)
    return review_and_checkpoint(personas, instrument)

def phase3(inputs):
    require_authorised_collection(inputs)
    evidence = ingest_validate_pseudonymise(inputs)
    themes = code_qualitative_evidence(evidence)
    statistics = calculate_reproducible_statistics(evidence)
    findings = synthesise_with_conflicts(themes, statistics)
    return review_and_checkpoint(findings, evidence_linked_recommendations(findings))

def phase4(history):
    return supervisor_review(history)
```
Question bank categories: context, goals, behaviours, friction, accessibility, adoption, trust and outcomes. Each question has ID, construct, target segment, response type, neutral wording, rationale and optional branching. Pilot instruments before claiming measurement validity. Report sampling limitations and missing data. No participants or data means hypotheses and instruments only, not validated personas. Preserve contradictions. Link findings to product decisions and proposed usability tests.
