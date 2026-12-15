import aiService from "../../ai/services/ai.service.js";
import { generateWithRetry } from "../../../utils/retry.utils.js";
import { downloadCV } from "../../../utils/cloudinary/downloadCV.js";
import { analysisResultSchema } from "../validations/applicant.validation.js";

async function analyzeApplicantCVAttempt({ cvUrl, job }) {
  if (!cvUrl || !job) {
    throw new Error("CV URL and job information are required");
  }

  const pdfBuffer = await downloadCV(cvUrl);
  const prompt = `
You are an expert HR recruitment and technical CV analysis system.

Analyze the attached applicant CV and compare it against the job below.

JOB INFORMATION:

Job Title: ${job.title}

Job Summary:
${job.summary ?? ""}

Job Description:
${job.description}

Responsibilities:
- ${(job.responsibilities ?? []).join("\n- ")}

Requirements:
- ${(job.requirements ?? []).join("\n- ")}

Required Skills:
${(job.skills ?? []).join(", ")}

YOUR TASKS:

1. Extract the applicant's name(with spaces), email, experience(e.g string "1 year", "3 years", "7 months") and phone number(without spaces) exactly as shown in the CV.
2. Analyze the applicant's CV.
3. Generate a concise professional summary of the applicant.
4. Extract technical and relevant professional skills.
5. Identify the applicant's experience based only on the CV.
6. Compare the applicant's skills with the job requirements.
7. Calculate a matching score between 0 and 100.
8. Identify matching skills and missing required skills.
9. Explain briefly why the applicant matches or does not match.

IMPORTANT RULES:

- Never invent skills, qualifications, or experience.
- Only consider information supported by the CV.
- Do not assume a skill is present just because it is mentioned in the job description.
- A matching skill must be supported by the applicant's CV.
- Missing skills should be selected from the job's required skills and requirements.
- Consider relevant experience, not just keyword matching.
- If experience is unclear, state that it is not clearly specified.
- If the name, email, or phone is not present, return null for that field.
- The matching score must reflect the overall suitability for this specific job.

RETURN ONLY VALID JSON using this exact structure:

{
  "applicantName": "Applicant name or null",
  "email": "Applicant email or null",
  "phone": "Applicant phone number or null",
  "experience": "Applicant experience or null",
  "aiAnalysis": {
    "summary": "Professional summary of the applicant",
    "skills": ["React", "Node.js"],
    "experience": "2 years of professional experience"
  },
  "matching": {
    "score": 85,
    "matchingSkills": ["React", "Node.js"],
    "missingSkills": ["Docker", "AWS"],
    "explanation": "Brief explanation of the matching result"
  }
}
`;

  const response = await aiService.generateContent(
    [
      { text: prompt },
      {
        inlineData: {
          mimeType: "application/pdf",
          data: pdfBuffer.toString("base64"),
        },
      },
    ],
    { responseMimeType: "application/json" },
  );

  return analysisResultSchema.parse(JSON.parse(response));
}

export async function analyzeApplicantCV({ cvUrl, job }) {
  try {
    return await generateWithRetry(() =>
      analyzeApplicantCVAttempt({ cvUrl, job }),
    );
  } catch (error) {
    console.error("Applicant CV Analysis Failed:", error.message);
    throw error;
  }
}
