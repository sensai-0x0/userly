# Metacogna example: research fixture
Illustrative scenario based on the stated vision of Symmetrical Intelligence: human insight and agent evaluation advancing together, with Predicted Intent Analysis and Butler as related research interests. This is not an audit of Metacogna's live website, repository, customers or current implementation.

```python
project = {project_id: "proj_metacogna_fixture", product: "Metacogna",
           objective: "Understand how prospective users perceive governed agent learning",
           evidence_status: "concept_only"}
brief = discover(project)
segments = hypothesise(["engineering leads", "agent developers", "research collaborators"])
questions = ["How do you currently verify agent outputs?",
             "Describe the last time an agent asked for information you had already supplied.",
             "What evidence would you need before approving a change to an agent procedure?"]
output = envelope(type="research.persona_hypotheses", payload=segments,
                  claims_status="proposed")
assert assure(output).does_not_claim_validated_participants
```
Example fast loop: agent asks for a documented vision; evaluator identifies existing context; agent retrieves it and corrects the brief. Session loop: propose a discovery-first rule if repeated evidence supports it. Phase loop: compare interruption rates and research accuracy on held-out fixtures before requesting approval. No invented survey responses, conversion metrics or customer validation.

Expected deliverables: brief, research questions, segment hypotheses, draft instrument, evaluation report and memory candidate if justified. Actual collection and findings remain blocked until authorised evidence exists.
