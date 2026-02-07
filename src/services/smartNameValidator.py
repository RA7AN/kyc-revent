#!/usr/bin/env python3
"""
Intelligent Name and Organization Validation Service (Lightweight Version)
Uses intelligent spaCy-based entity extraction with contextual understanding
"""

import spacy
import re
import sys
import json
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# Load spaCy model
try:
    nlp = spacy.load("en_core_web_sm")
    print("✅ spaCy model loaded successfully", file=sys.stderr)
except Exception as e:
    print(f"❌ Error loading spaCy model: {e}", file=sys.stderr)
    sys.exit(1)

def clean_and_normalize_text(text):
    """Clean and normalize text for better entity extraction"""
    if not text:
        return ""
    
    # Fix common OCR errors and formatting issues
    text = re.sub(r'\s+', ' ', text)  # Multiple spaces to single
    text = re.sub(r'([a-z])([A-Z])', r'\1 \2', text)  # Add spaces between camelCase
    text = text.replace('|', ' ').replace('_', ' ')  # Replace separators
    text = re.sub(r'[^\w\s\-\'\.]', ' ', text)  # Remove special chars except basic punctuation
    
    return text.strip()

def extract_person_names_intelligently(text):
    """Extract person names using intelligent contextual understanding"""
    if not text or len(text.strip()) < 10:
        return []
    
    cleaned_text = clean_and_normalize_text(text)
    names = []
    
    # First pass: Use spaCy NER
    doc = nlp(cleaned_text)
    for ent in doc.ents:
        if ent.label_ == "PERSON" and len(ent.text.strip()) > 3:
            names.append(ent.text.strip())
    
    # Second pass: Contextual extraction using document structure understanding
    sections = text.split('\n')
    
    for section in sections:
        section_clean = clean_and_normalize_text(section)
        section_lower = section_clean.lower()
        
        # Check if this section likely contains person names
        name_indicators = [
            'name', 'names', 'holder', 'owner', 'person', 'individual', 
            'passport', 'اسم', 'صاحب'
        ]
        
        has_name_context = any(indicator in section_lower for indicator in name_indicators)
        
        if has_name_context:
            # Extract name-like patterns from name-relevant sections
            patterns = [
                # Structured formats: "Names: JOHN DOE"
                r'(?:names?|holder|owner|person)\s*:?\s*([A-Z][A-Za-z\-\']+(?:\s+[A-Z][A-Za-z\-\']+){1,3})',
                
                # Names followed by document context
                r'([A-Z][A-Z\-]{2,15}(?:\s+[A-Z][A-Z\-]{2,15}){1,3})(?=\s*(?:nationality|united\s+arab|date|sex|male|female))',
            ]
            
            for pattern in patterns:
                matches = re.findall(pattern, section_clean, re.IGNORECASE)
                names.extend(matches)
    
    # Third pass: Look for standalone name patterns (2-4 capitalized words)
    lines = text.split('\n')
    for line in lines:
        line_clean = clean_and_normalize_text(line)
        
        # Skip lines with obvious non-name content
        if any(exclude in line_clean.upper() for exclude in [
            'LICENSE', 'COMMERCIAL', 'PASSPORT', 'NATIONALITY', 'EMIRATES', 'DATE', 'SEX'
        ]):
            continue
        
        words = line_clean.split()
        for i in range(len(words) - 1):
            potential_name = []
            for j in range(i, min(i + 4, len(words))):
                word = words[j].strip('.,()[]{}')
                if re.match(r'^[A-Z][a-z\-\']+$', word) and len(word) > 1:
                    potential_name.append(word)
                else:
                    break
            
            if 2 <= len(potential_name) <= 4:
                name_candidate = ' '.join(potential_name)
                if _validate_person_name(name_candidate):
                    names.append(name_candidate)
    
    # Deduplicate and return
    return list(set([name for name in names if _validate_person_name(name)]))

def extract_company_names_intelligently(text):
    """Extract company names using intelligent contextual understanding"""
    if not text or len(text.strip()) < 10:
        return []
    
    cleaned_text = clean_and_normalize_text(text)
    companies = []
    
    # First pass: Use spaCy NER
    doc = nlp(cleaned_text)
    for ent in doc.ents:
        if ent.label_ == "ORG" and len(ent.text.strip()) > 5:
            companies.append(ent.text.strip())
    
    # Second pass: Contextual extraction for company-relevant sections
    sections = text.split('\n')
    
    for section in sections:
        section_clean = clean_and_normalize_text(section)
        section_lower = section_clean.lower()
        
        # Check if this section likely contains company information
        company_indicators = [
            'company', 'bank', 'account holder', 'organization', 
            'business', 'trading', 'شركة', 'اسم الشركة'
        ]
        
        has_company_context = any(indicator in section_lower for indicator in company_indicators)
        
        if has_company_context:
            # Extract company patterns
            patterns = [
                # Structured formats: "Account Holder: COMPANY NAME"
                r'(?:account\s+holder|company\s+name|اسم\s+الشركة)\s*:?\s*([A-Z][A-Za-z\s&\.\(\)]{10,100})',
                
                # Companies with legal suffixes
                r'([A-Z][A-Za-z\s&\.\(\)]{5,100}(?:BANK|COMPANY|LLC|PSC|GROUP|CORP|LTD|L\.L\.C))',
            ]
            
            for pattern in patterns:
                matches = re.findall(pattern, section_clean, re.IGNORECASE)
                companies.extend([match.strip() for match in matches])
    
    # Third pass: Look for lines that are likely company names
    lines = text.split('\n')
    for line in lines:
        line_clean = clean_and_normalize_text(line)
        line_lower = line_clean.lower()
        
        # Check for business keywords and reasonable length
        if (any(keyword in line_lower for keyword in ['bank', 'company', 'trading', 'systems', 'corp', 'llc']) and
            10 <= len(line_clean) <= 100 and
            not any(exclude in line_lower for exclude in ['license details', 'expiry date'])):
            companies.append(line_clean)
    
    # Deduplicate and return
    return list(set([company for company in companies if _validate_company_name(company)]))

def _validate_person_name(name):
    """Validate if a string is likely a person's name"""
    if not name or len(name.strip()) < 3:
        return False
    
    words = name.split()
    if not (2 <= len(words) <= 4):
        return False
    
    # Check for business/non-name indicators
    exclude_terms = [
        'bank', 'company', 'corp', 'llc', 'group', 'emirates', 
        'passport', 'license', 'commercial', 'trading', 'systems'
    ]
    
    name_lower = name.lower()
    if any(term in name_lower for term in exclude_terms):
        return False
    
    # Should be mostly alphabetic with reasonable capitalization
    alpha_ratio = sum(c.isalpha() or c.isspace() or c in "-'" for c in name) / len(name)
    if alpha_ratio < 0.8:
        return False
    
    return True

def _validate_company_name(company):
    """Validate if a string is likely a company name"""
    if not company or len(company.strip()) < 5:
        return False
    
    company_lower = company.lower()
    
    # Must contain business indicators
    business_terms = [
        'bank', 'company', 'corp', 'llc', 'group', 'trading', 
        'systems', 'software', 'equipment', 'psc', 'ltd'
    ]
    
    has_business_term = any(term in company_lower for term in business_terms)
    if not has_business_term:
        return False
    
    # Should not contain document/field names
    exclude_terms = ['license details', 'expiry date', 'activity type', 'register']
    if any(term in company_lower for term in exclude_terms):
        return False
    
    return True

def calculate_similarity_with_tfidf(chunks1, chunks2):
    """Calculate similarity using TF-IDF and cosine similarity"""
    if not chunks1 or not chunks2:
        return 0.0, None, []
    
    # Combine all chunks for TF-IDF vectorization
    all_chunks = chunks1 + chunks2
    
    # Create TF-IDF vectors
    vectorizer = TfidfVectorizer(lowercase=True, stop_words='english', ngram_range=(1, 2))
    tfidf_matrix = vectorizer.fit_transform(all_chunks)
    
    # Split back into original groups
    matrix1 = tfidf_matrix[:len(chunks1)]
    matrix2 = tfidf_matrix[len(chunks1):]
    
    # Calculate cosine similarities
    similarities = cosine_similarity(matrix1, matrix2)
    
    # Find best match
    best_score = similarities.max()
    best_indices = np.unravel_index(similarities.argmax(), similarities.shape)
    
    matched_pair = [chunks1[best_indices[0]], chunks2[best_indices[1]]]
    
    # Get top scores for debugging
    top_scores = []
    flat_similarities = similarities.flatten()
    top_indices = flat_similarities.argsort()[-5:][::-1]  # Top 5 matches
    
    for idx in top_indices:
        i, j = np.unravel_index(idx, similarities.shape)
        score = similarities[i, j]
        top_scores.append({
            "chunk1": chunks1[i],
            "chunk2": chunks2[j], 
            "score": float(score)
        })
    
    return float(best_score), matched_pair, top_scores

def main():
    """Main function for intelligent entity matching"""
    try:
        if len(sys.argv) != 4:
            print(json.dumps({"error": "Usage: python smartNameValidator.py <match_type> <text1> <text2>"}), file=sys.stderr)
            sys.exit(1)
        
        match_type = sys.argv[1]  # 'identity' or 'company'
        text1 = sys.argv[2]
        text2 = sys.argv[3]
        
        print(f"🧠 Processing {match_type} matching with intelligent approach...", file=sys.stderr)
        
        # Extract entities using intelligent contextual understanding
        if match_type == 'identity':
            chunks1 = extract_person_names_intelligently(text1)
            chunks2 = extract_person_names_intelligently(text2)
            threshold = 0.6  # Lower threshold for names (more variation due to OCR)
        elif match_type == 'company':
            chunks1 = extract_company_names_intelligently(text1)
            chunks2 = extract_company_names_intelligently(text2)
            threshold = 0.7  # Higher threshold for company names
        else:
            print(json.dumps({"error": f"Unknown match_type: {match_type}"}), file=sys.stderr)
            sys.exit(1)
        
        print(f"📝 Intelligently extracted {len(chunks1)} entities from text1: {chunks1}", file=sys.stderr)
        print(f"📝 Intelligently extracted {len(chunks2)} entities from text2: {chunks2}", file=sys.stderr)
        
        # Perform similarity matching
        best_score, best_pair, all_scores = calculate_similarity_with_tfidf(chunks1, chunks2)
        match_found = best_score >= threshold
        
        result = {
            "match": match_found,
            "score": round(best_score, 4),
            "matched_pair": best_pair,
            "threshold": threshold,
            "chunks1": chunks1,
            "chunks2": chunks2,
            "match_type": match_type,
            "method": "intelligent_contextual_spacy",
            "top_scores": all_scores[:3]  # Top 3 matches for debugging
        }
        
        print(json.dumps(result))
        
    except Exception as e:
        error_result = {
            "error": str(e),
            "match": False,
            "score": 0.0,
            "method": "intelligent_contextual_spacy"
        }
        print(json.dumps(error_result))
        sys.exit(1)

if __name__ == "__main__":
    main()