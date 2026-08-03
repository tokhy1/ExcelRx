DO $$
DECLARE
  tid UUID;
BEGIN
  SELECT id INTO tid FROM questionnaire_templates WHERE title = 'Hair Loss Assessment' LIMIT 1;

  INSERT INTO questionnaire_questions (id, template_id, question_text, type, options, is_required, order_index, flag_rules)
  VALUES
    (gen_random_uuid(), tid, 'Are you currently pregnant or breastfeeding?', 'boolean', null, true, 0, '[{"operator":"equals","value":true,"action":"reject","message":"This treatment is not suitable during pregnancy"}]'),
    (gen_random_uuid(), tid, 'How long have you been experiencing hair loss?', 'single_choice', '[{"label":"Less than 6 months","value":"lt6"},{"label":"6-12 months","value":"6to12"},{"label":"1-2 years","value":"1to2"},{"label":"More than 2 years","value":"gt2"}]', true, 1, null),
    (gen_random_uuid(), tid, 'Have you been diagnosed with any scalp conditions?', 'single_choice', '[{"label":"No","value":"no"},{"label":"Psoriasis","value":"psoriasis"},{"label":"Seborrheic Dermatitis","value":"dermatitis"},{"label":"Other","value":"other"}]', true, 2, '[{"operator":"in","value":["psoriasis","dermatitis"],"action":"refer","message":"Scalp condition detected - needs doctor review"}]'),
    (gen_random_uuid(), tid, 'List any medications you are currently taking', 'text', null, false, 3, null);
END $$;
