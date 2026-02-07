#!/usr/bin/env python3
"""
Name and Organization Validation Service using Hybrid Approach
Uses improved regex + spaCy NER for more reliable entity extraction
"""

import spacy
import re
import sys
import json
import torch
import torch.nn.functional as F
from sentence_transformers import SentenceTransformer

# Load both models
try:
    model = SentenceTransformer('paraphrase-MiniLM-L6-v2')  # ~80MB, good balance
    nlp = spacy.load("en_core_web_sm")
    print("✅ Both sentence transformer and spaCy models loaded successfully", file=sys.stderr)
except Exception as e:
    print(f"❌ Error loading models: {e}", file=sys.stderr)
    sys.exit(1)

def clean_text(text):
    """Basic text cleaning for better matching"""
    if not text:
        return ""
    
    # Remove excessive whitespace and normalize
    text = re.sub(r'\s+', ' ', text.strip())
    # Remove special characters but keep parentheses for company names
    text = re.sub(r'[^\w\s\(\)\-&]', ' ', text)
    return text

def extract_identity_chunks(text):
    """Extract potential name chunks using regex, then filter with spaCy NER"""
    # First extract candidate chunks using improved regex patterns
    candidate_chunks = []
    
    # General name extraction patterns - work across different document types
    name_patterns = [
        # Explicit name fields (passport, ID, forms) - handle both mixed case and ALL CAPS
        r'(?:Names?|Full\s+Name|Given\s+Name|Surname)\s*:?\s*([A-Z][A-Z\s\-\']{2,50})(?:\s+(?:Nationality|Date|Sex|Male|Female|Born|Age|P\s+ARE))',
        r'(?:Names?|Full\s+Name|Given\s+Name|Surname)\s*:?\s*([A-Z][a-z\s\-\']{3,50})(?:\s+(?:Nationality|Date|Sex|Male|Female|Born|Age))',
        
        # Holder/Owner patterns
        r'(?:Name\s+of\s+)?(?:Holder|Owner|Person|Individual)\s*:?\s*([A-Z][A-Za-z\s\-\']{3,50})',
        
        # Account/document holder patterns
        r'Account\s+Holder\s*:?\s*([A-Z][A-Za-z\s\-\']{3,50})',
        r'Document\s+Holder\s*:?\s*([A-Z][A-Za-z\s\-\']{3,50})',
        
        # All caps names followed by document fields
        r'([A-Z]{2,}(?:\s+[A-Z\-]{2,}){1,4})(?:\s+(?:Nationality|Date|Sex|Male|Female|Passport|ID|License))',
        
        # Mixed case names followed by document fields  
        r'([A-Z][a-z]+(?:\s+[A-Z][a-z\-\']+){1,4})(?:\s+(?:Nationality|Date|Born|Age))',
        
        # Arabic name indicators
        r'اسم\s*:?\s*([A-Z][A-Za-z\s\-\']{3,50})',
        
        # Trade license patterns - person names before "License Activities"
        r'([A-Z][A-Z\s]{10,50})\s+License\s+Activities',
    ]
    
    for pattern in name_patterns:
        matches = re.findall(pattern, text, re.IGNORECASE | re.MULTILINE)
        for match in matches:
            cleaned = clean_text(match)
            if len(cleaned) > 3:
                candidate_chunks.append(cleaned)
    
    # Additional heuristic: Look for capitalized sequences
    lines = text.split('\n')
    for line in lines:
        # Skip lines with business indicators
        if any(keyword in line.upper() for keyword in ['LICENSE', 'PERMIT', 'CERTIFICATE', 'COMPANY', 'BANK', 'CORPORATION']):
            continue
            
        words = line.split()
        for i in range(len(words) - 1):
            name_sequence = []
            for j in range(i, min(i + 4, len(words))):
                word = words[j].strip()
                if re.match(r'^[A-Z][a-z\-\']+$', word) and len(word) > 1:
                    name_sequence.append(word)
                else:
                    break
            
            if len(name_sequence) >= 2:
                candidate_name = ' '.join(name_sequence)
                candidate_chunks.append(candidate_name)
    
    # Now filter candidates using spaCy NER to find actual PERSON entities
    person_chunks = []
    for chunk in set(candidate_chunks):
        if is_likely_person_name(chunk):
            # Use spaCy to verify it's a person
            doc = nlp(chunk)
            for ent in doc.ents:
                if ent.label_ == 'PERSON':
                    person_chunks.append(chunk)
                    break
            else:
                # If spaCy doesn't detect it but it passes our heuristics, include it
                # (spaCy may miss names in OCR text)
                if looks_like_person_name_heuristic(chunk):
                    person_chunks.append(chunk)
    
    return list(set(person_chunks))

def looks_like_person_name_heuristic(text):
    """Additional heuristic for person names that spaCy might miss"""
    if not text:
        return False
    
    # Check if it's a reasonable person name format
    words = text.split()
    if len(words) < 2 or len(words) > 5:
        return False
    
    # All words should be capitalized and mostly alphabetic
    for word in words:
        if not re.match(r'^[A-Z][a-z\-\']*$', word):
            return False
    
    # Should not contain business/location indicators
    business_indicators = ['BANK', 'COMPANY', 'CORP', 'LLC', 'GROUP', 'EMIRATES', 'DUBAI', 'UAE']
    for indicator in business_indicators:
        if indicator in text.upper():
            return False
    
    return True

def is_likely_person_name(text):
    """Heuristic to determine if text is likely a person's name"""
    if not text or len(text) < 3:
        return False
    
    # Remove common non-name indicators
    exclude_keywords = [
        'DATE', 'ISSUE', 'EXPIRY', 'PASSPORT', 'NATIONALITY', 'BIRTH', 'SEX', 
        'TYPE', 'CODE', 'AUTHORITY', 'LICENSE', 'COMMERCIAL', 'BANK', 'COMPANY', 
        'PSC', 'LLC', 'CORP', 'GROUP', 'GOVERNMENT', 'MINISTRY', 'DEPARTMENT',
        'CERTIFICATE', 'DOCUMENT', 'REGISTRATION', 'NUMBER', 'ADDRESS', 'PHONE',
        'EMAIL', 'WEBSITE', 'ACTIVITY', 'BUSINESS', 'TRADE', 'SERVICE'
    ]
    
    text_upper = text.upper()
    if any(keyword in text_upper for keyword in exclude_keywords):
        return False
    
    # Check for reasonable name characteristics
    words = text.split()
    if len(words) > 6:  # Too many words, likely not a name
        return False
    
    # Should have mostly alphabetic characters
    alpha_ratio = sum(c.isalpha() or c.isspace() for c in text) / len(text)
    if alpha_ratio < 0.8:
        return False
    
    # Should start with capital letter and have reasonable length
    if not re.match(r'^[A-Z][A-Za-z\s\-\']{2,50}$', text):
        return False
    
    return True

def extract_company_chunks(text):
    """Extract potential company/organization chunks using regex + spaCy NER"""
    candidate_chunks = []
    
    # Company name patterns
    company_patterns = [
        r'Account\s+Holder\s*:?\s*([A-Z][A-Za-z\s\(\)\-&]{5,60})',
        r'Company\s+Name\s*:?\s*([A-Z][A-Za-z\s\(\)\-&]{5,60})',
        r'اسم\s+الشركة\s*([A-Z][A-Za-z\s\(\)\-&]{5,60})',  # Arabic company name
        r'([A-Z\s]{3,50}(?:BANK|COMPANY|LLC|PSC|GROUP|CORP|LTD|INC)(?:\s*\([A-Z]+\))?)',
        r'([A-Z][A-Za-z\s\(\)\-&]{5,60}(?:BANK|COMPANY|LLC|PSC|GROUP))',
    ]
    
    for pattern in company_patterns:
        matches = re.findall(pattern, text, re.IGNORECASE | re.MULTILINE)
        for match in matches:
            cleaned = clean_text(match)
            if len(cleaned) > 5:
                candidate_chunks.append(cleaned)
    
    # Look for lines that contain company indicators
    lines = text.split('\n')
    for line in lines:
        cleaned = clean_text(line)
        if any(indicator in cleaned.upper() for indicator in ['BANK', 'COMPANY', 'PSC', 'LLC', 'GROUP', 'CORP']):
            if 5 <= len(cleaned) <= 80:
                candidate_chunks.append(cleaned)
    
    # Filter using spaCy NER to find ORG entities
    org_chunks = []
    for chunk in set(candidate_chunks):
        # Use spaCy to verify it's an organization
        doc = nlp(chunk)
        for ent in doc.ents:
            if ent.label_ == 'ORG':
                org_chunks.append(chunk)
                break
        else:
            # If spaCy doesn't detect it but it has business indicators, include it
            if any(indicator in chunk.upper() for indicator in ['BANK', 'COMPANY', 'PSC', 'LLC', 'GROUP', 'CORP']):
                org_chunks.append(chunk)
    
    return list(set(org_chunks))

def semantic_similarity_match(chunks1, chunks2, threshold=0.75):
    """
    Find best semantic match between two lists of text chunks
    Returns: (match_found, best_score, matched_pair, all_scores)
    """
    if not chunks1 or not chunks2:
        return False, 0.0, None, []
    
    # Encode all chunks
    embeddings1 = model.encode(chunks1)
    embeddings2 = model.encode(chunks2)
    
    # Convert to tensors for efficient computation
    emb1_tensor = torch.tensor(embeddings1)
    emb2_tensor = torch.tensor(embeddings2)
    
    # Compute all pairwise similarities
    similarities = F.cosine_similarity(emb1_tensor.unsqueeze(1), emb2_tensor.unsqueeze(0), dim=2)
    
    # Find best match
    best_score = similarities.max().item()
    best_indices = (similarities == best_score).nonzero(as_tuple=True)
    
    if len(best_indices[0]) > 0:
        i, j = best_indices[0][0].item(), best_indices[1][0].item()
        best_pair = (chunks1[i], chunks2[j])
    else:
        best_pair = None
    
    # Create detailed score matrix for debugging
    all_scores = []
    for i, chunk1 in enumerate(chunks1):
        for j, chunk2 in enumerate(chunks2):
            score = similarities[i, j].item()
            all_scores.append({
                'chunk1': chunk1,
                'chunk2': chunk2,
                'score': round(score, 4)
            })
    
    # Sort by score for easier debugging
    all_scores.sort(key=lambda x: x['score'], reverse=True)
    
    match_found = best_score >= threshold
    return match_found, round(best_score, 4), best_pair, all_scores[:10]  # Top 10 scores

def main():
    """
    Main function - handles command line arguments for identity/company matching
    """
    try:
        if len(sys.argv) != 4:
            print(json.dumps({"error": "Usage: python nameValidator.py <match_type> <text1> <text2>"}), file=sys.stderr)
            sys.exit(1)
        
        match_type = sys.argv[1]  # 'identity' or 'company'
        text1 = sys.argv[2]
        text2 = sys.argv[3]
        
        print(f"🔍 Processing {match_type} matching with hybrid approach...", file=sys.stderr)
        
        # Extract relevant chunks based on match type
        if match_type == 'identity':
            chunks1 = extract_identity_chunks(text1)  # Uses regex + spaCy PERSON NER
            chunks2 = extract_identity_chunks(text2)
            threshold = 0.70  # Lower threshold for names (more variation)
        elif match_type == 'company':
            chunks1 = extract_company_chunks(text1)   # Uses regex + spaCy ORG NER  
            chunks2 = extract_company_chunks(text2)
            threshold = 0.75  # Higher threshold for company names
        else:
            print(json.dumps({"error": f"Unknown match_type: {match_type}"}), file=sys.stderr)
            sys.exit(1)
        
        print(f"📝 Extracted {len(chunks1)} chunks from text1", file=sys.stderr)
        print(f"📝 Extracted {len(chunks2)} chunks from text2", file=sys.stderr)
        
        # Perform semantic matching
        match_found, best_score, best_pair, all_scores = semantic_similarity_match(chunks1, chunks2, threshold)
        
        result = {
            "match": match_found,
            "score": best_score,
            "matched_pair": best_pair,
            "threshold": threshold,
            "chunks1": chunks1,
            "chunks2": chunks2,
            "match_type": match_type,
            "method": "hybrid_regex_spacy_semantic",
            "top_scores": all_scores
        }
        
        print(json.dumps(result))
        
    except Exception as e:
        error_result = {
            "error": str(e),
            "match": False,
            "score": 0.0
        }
        print(json.dumps(error_result), file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    main()