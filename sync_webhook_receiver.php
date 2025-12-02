<?php
/**
 * Webhook Receiver for GoodDelivery → Colivry Status Synchronization
 * 
 * This script receives webhook notifications from GoodDelivery when a package status changes,
 * maps the status to Colivry's format, and updates the corresponding order in Colivry.
 * 
 * @author Manus AI
 * @date 30 Novembre 2025
 */

// Configuration for Colivry API
// NOTE: Replace with your actual Colivry API token and base URL
const COLIVRY_API_BASE_URL = 'https://www.colivry.co/api/v1';
const COLIVRY_ACCESS_TOKEN = 'YOUR_COLIVRY_ACCESS_TOKEN'; // Replace with the actual token

// GoodDelivery Statuses to Colivry Statuses Mapping
$status_mapping = [
    // Successful Delivery / Completion
    "Livré" => "delivered",
    "livre(facture)" => "delivered",
    "Remboursé" => "refunded",
    
    // In Transit / Processing
    "Expédié" => "shipped",
    "Prèt pour expédition" => "ready_for_shipment",
    "Reçu par livreur" => "out_for_delivery",
    "En cours" => "in_progress",
    "Mise en distribution" => "out_for_delivery",
    "Programmé" => "scheduled",
    "Ajouté" => "new",
    
    // Pickup / Return Logistics
    "ramasse" => "pickup_at_agency",
    "ramasser en agence" => "pickup_at_agency",
    "Retourné vers agence oujda" => "returned_to_agency",
    "Retourné vers agence Tanger" => "returned_to_agency",
    "Retourné vers agence Tétouan" => "returned_to_agency",
    "retourner vers agence kech" => "returned_to_agency",
    "retourner vers agence marrakech" => "returned_to_agency",
    "Retourné" => "returned",
    "Retour client expédié" => "return_shipped",
    "Retour client reçu" => "return_received",
    "Retour livreur expédié" => "return_shipped_by_driver",
    "Retour livreur non reçu" => "return_not_received_by_driver",
    "Retirer du stock" => "removed_from_stock",
    "Demande de retour" => "return_requested",
    "En attente de retour" => "awaiting_return",
    
    // Failed Delivery / Exceptions
    "Annulé" => "canceled",
    "Annuler" => "canceled",
    "Refusé" => "refused",
    "Endomagé" => "damaged",
    "Perdu" => "lost",
    "Faux destination" => "wrong_address",
    "Hors zone" => "out_of_zone",
    "Injoignable" => "unreachable",
    "Pas de réponse" => "no_answer",
    "Pas de réponse 1 jour" => "no_answer",
    "Pas de réponse 2 fois" => "no_answer",
    "Pas de réponse 3 fois" => "no_answer",
    "Pas de réponse après le déplacement" => "no_answer",
    "2 ème jours sans réponse" => "no_answer",
    "3 ème jours sans réponse" => "no_answer",
    "Reporté" => "rescheduled",
    "client en voyage" => "recipient_traveling",
    
    // Information / Other
    "confirmer" => "confirmed",
    "Demande de suivi" => "tracking_requested",
    "En attente" => "pending",
    "Change" => "change_requested",
    "Changement adresse" => "address_change",
    "Changement destinataire" => "recipient_change",
    "Interessé" => "interested",
    "La poste de maroc" => "post_office_transfer",
];

/**
 * Function to send status update to Colivry API
 * 
 * @param string $colivry_id The Colivry order ID (e.g., CLV-20251128103713862)
 * @param string $new_status The mapped Colivry status
 * @param string $note Additional note from GoodDelivery
 * @param string $date_report The date of the status report
 * @return array Returns ['success' => bool, 'http_code' => int, 'response' => string]
 */
function updateColivryStatus($colivry_id, $new_status, $note, $date_report = null) {
    // Try multiple endpoint patterns based on Colivry API structure
    // Pattern 1: PUT /orders/{order-id}/status
    // Pattern 2: PATCH /orders/{order-id}
    // Pattern 3: PUT /orders/{order-id}
    
    $endpoints = [
        COLIVRY_API_BASE_URL . "/orders/{$colivry_id}/status",
        COLIVRY_API_BASE_URL . "/orders/{$colivry_id}",
    ];
    
    $payload = [
        'status' => $new_status,
        'state' => $new_status, // Some APIs use 'state' instead of 'status'
        'note' => $note,
    ];
    
    if ($date_report) {
        $payload['date_report'] = $date_report;
    }
    
    $json_payload = json_encode($payload);
    
    $last_error = null;
    $last_http_code = null;
    $last_response = null;
    
    // Try each endpoint pattern
    foreach ($endpoints as $url) {
        $ch = curl_init($url);
        
        // Try PUT first
        curl_setopt($ch, CURLOPT_CUSTOMREQUEST, "PUT");
        curl_setopt($ch, CURLOPT_POSTFIELDS, $json_payload);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            'Content-Type: application/json',
            'Authorization: Bearer ' . COLIVRY_ACCESS_TOKEN,
            'Accept: application/json',
        ]);
        
        $response = curl_exec($ch);
        $http_code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curl_error = curl_error($ch);
        curl_close($ch);
        
        // If PUT works, return success
        if ($http_code >= 200 && $http_code < 300) {
            logApiCall($colivry_id, $new_status, $http_code, $response, true);
            return ['success' => true, 'http_code' => $http_code, 'response' => $response];
        }
        
        // Try PATCH if PUT failed
        $ch = curl_init($url);
        curl_setopt($ch, CURLOPT_CUSTOMREQUEST, "PATCH");
        curl_setopt($ch, CURLOPT_POSTFIELDS, $json_payload);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            'Content-Type: application/json',
            'Authorization: Bearer ' . COLIVRY_ACCESS_TOKEN,
            'Accept: application/json',
        ]);
        
        $response = curl_exec($ch);
        $http_code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        
        if ($http_code >= 200 && $http_code < 300) {
            logApiCall($colivry_id, $new_status, $http_code, $response, true);
            return ['success' => true, 'http_code' => $http_code, 'response' => $response];
        }
        
        $last_error = $curl_error ?: "HTTP {$http_code}";
        $last_http_code = $http_code;
        $last_response = $response;
    }
    
    // All attempts failed
    logApiCall($colivry_id, $new_status, $last_http_code, $last_response, false);
    return [
        'success' => false, 
        'http_code' => $last_http_code, 
        'response' => $last_response,
        'error' => $last_error
    ];
}

/**
 * Log API calls for debugging
 */
function logApiCall($colivry_id, $status, $http_code, $response, $success) {
    $log_entry = sprintf(
        "[%s] ID: %s, Status: %s, HTTP: %s, Success: %s, Response: %s\n",
        date('Y-m-d H:i:s'),
        $colivry_id,
        $status,
        $http_code,
        $success ? 'YES' : 'NO',
        substr($response, 0, 500) // Limit response length
    );
    
    file_put_contents('colivry_api_log.txt', $log_entry, FILE_APPEND);
}

/**
 * Log incoming webhook data
 */
function logWebhook($data) {
    $log_entry = sprintf(
        "[%s] Webhook Data: %s\n",
        date('Y-m-d H:i:s'),
        json_encode($data)
    );
    
    file_put_contents('gooddelivery_webhook_log.txt', $log_entry, FILE_APPEND);
}

// Set response headers
header('Content-Type: application/json');

// Main Webhook Logic
try {
    // 1. Read the JSON payload from the GoodDelivery Webhook
    $json_data = file_get_contents('php://input');
    $data = json_decode($json_data, true);
    
    // Log the incoming webhook data for debugging
    logWebhook($data);
    
    // 2. Validate required fields
    if (!isset($data['code'], $data['status'])) {
        http_response_code(400);
        echo json_encode([
            'success' => false, 
            'message' => 'Invalid data received from webhook. Missing required fields: code, status.'
        ]);
        exit;
    }
    
    $gooddelivery_status = trim($data['status']);
    $colivry_id = $data['code']; // Assuming 'code' field contains the Colivry ID (CLV-XXXX)
    $note = isset($data['note']) ? $data['note'] : '';
    $date_report = isset($data['date_report']) ? $data['date_report'] : date('Y-m-d H:i:s');
    
    // 3. Map the GoodDelivery status to the Colivry equivalent
    if (!isset($status_mapping[$gooddelivery_status])) {
        http_response_code(400);
        echo json_encode([
            'success' => false, 
            'message' => "Unknown GoodDelivery status: '{$gooddelivery_status}'. Mapping required.",
            'received_status' => $gooddelivery_status,
            'available_mappings' => array_keys($status_mapping)
        ]);
        exit;
    }
    
    $colivry_status = $status_mapping[$gooddelivery_status];
    
    // 4. Send the status update to the Colivry API
    $result = updateColivryStatus($colivry_id, $colivry_status, $note, $date_report);
    
    // 5. Respond to the GoodDelivery Webhook
    if ($result['success']) {
        http_response_code(200);
        echo json_encode([
            'success' => true, 
            'message' => "Status updated successfully on Colivry for ID: {$colivry_id} to status: {$colivry_status}.",
            'colivry_id' => $colivry_id,
            'gooddelivery_status' => $gooddelivery_status,
            'colivry_status' => $colivry_status
        ]);
    } else {
        http_response_code(500);
        echo json_encode([
            'success' => false, 
            'message' => "Failed to update status on Colivry API. HTTP Code: {$result['http_code']}. Check colivry_api_log.txt for details.",
            'colivry_id' => $colivry_id,
            'http_code' => $result['http_code'],
            'error' => $result['error'] ?? 'Unknown error'
        ]);
    }
    
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false, 
        'message' => 'Internal server error: ' . $e->getMessage(),
        'trace' => $e->getTraceAsString()
    ]);
    
    // Log the exception
    file_put_contents('webhook_errors.log', 
        "[" . date('Y-m-d H:i:s') . "] Exception: " . $e->getMessage() . "\n" . $e->getTraceAsString() . "\n", 
        FILE_APPEND
    );
}
?>

