
step 1

get data (bons de sortie > colis)

(XMLHttpRequest)  data format 
Request URL:
https://www.colivry.co/api/v1/exit-vouchers
Request Method:
GET

{current_page: 1, data: [{key: "BLS-20250811194520755", created_at: "11-08-2025 19:08:20",…},…],…}
current_page
: 
1
data
: 
[{key: "BLS-20250811194520755", created_at: "11-08-2025 19:08:20",…},…]
0
: 
{key: "BLS-20250811194520755", created_at: "11-08-2025 19:08:20",…}
1
: 
{key: "BLS-20250710180045906", created_at: "10-07-2025 18:07:45",…}
created_at
: 
"10-07-2025 18:07:45"
deleted_at
: 
null
delivery_employee
: 
{key: "418d2100-b3bb-4fde-b7cf-a2b560d7c4f5", last_name: "piere", first_name: "piere",…}
key
: 
"BLS-20250710180045906"
orders
: 
[,…]
0
: 
{key: "CLV-20250710163933884", article_name: "1 Anonymous, 1 لا تثق بأحد", quantity: 2, price: 98,…}
1
: 
{key: "CLV-20250710163933959", article_name: "1 Ailes Royales, 1 لا تثق بأحد", quantity: 2, price: 133,…}
2
: 
{key: "CLV-20250623190447263", article_name: "Dybala 4 bandes, لا تثق بأحد, الوليدة, Sérénité",…}
updated_at
: 
"2025-07-10T18:00:45.000000Z"
2
: 
{key: "BLS-20250626182441694", created_at: "26-06-2025 18:06:41",…}
3
: 
{key: "BLS-20250625191656931", created_at: "25-06-2025 19:06:56",…}
4
: 
{key: "BLS-20250417095121124", created_at: "17-04-2025 09:04:21",…}
5
: 
{key: "BLS-20250404202331563", created_at: "04-04-2025 20:04:31",…}
6
: 
{key: "BLS-20231202222733834", created_at: "02-12-2023 22:12:33",…}
first_page_url
: 
"https://www.colivry.co/api/v1/exit-vouchers?page=1"
from
: 
1
last_page
: 
1
last_page_url
: 
"https://www.colivry.co/api/v1/exit-vouchers?page=1"
links
: 
[{url: null, label: "&laquo; Previous", active: false},…]
0
: 
{url: null, label: "&laquo; Previous", active: false}
active
: 
false
label
: 
"&laquo; Previous"
url
: 
null
1
: 
{url: "https://www.colivry.co/api/v1/exit-vouchers?page=1", label: "1", active: true}
active
: 
true
label
: 
"1"
url
: 
"https://www.colivry.co/api/v1/exit-vouchers?page=1"
2
: 
{url: null, label: "Next &raquo;", active: false}
active
: 
false
label
: 
"Next &raquo;"
url
: 
null
next_page_url
: 
null
path
: 
"https://www.colivry.co/api/v1/exit-vouchers"
per_page
: 
100
prev_page_url
: 
null
to
: 
7
total
: 
7

next maping the data > 

example >
Code d'envoi	Article	Tél	Prix (DH)	Quantité	Ville	Adresse	Client	Remarque	Boutique	Statut
1	CLV-20250811175549677	1 Dybala 4 bandes	0716583916	74	1	Ain Taoujdate	Ain Taoujdate	Hamza Zakri	-	TATTOOWING	Retournée/Annulée

to this form 

Mise à jour colis
Destinataire:
Téléphone:
ID Intern:
Ville:
Choisissez une ville
Addresse:
Produit:
 Depuis stock
Prix:
Note:


---- note (ID Intern: is Code d'envoi on colivry)
---- note 

posting data to good delivry 

Request URL:
https://gooddelivery.ma/is-admin/inc/ramassage.php
Request Method:
POST


on now wnt the status change on (Etat ) its shold be updated pn colivry


Request Method:
GET
Status Code:
200 OK
Remote Address:
50.87.170.207:443
Referrer Policy:
strict-origin-when-cross-origin
access-control-allow-origin:
https://www.app.colivry.co
cache-control:
no-cache, private
content-encoding:
gzip
content-type:
application/json
date:
Mon, 01 Dec 2025 12:26:47 GMT
host-header:
c2hhcmVkLmJsdWVob3N0LmNvbQ==
server:
nginx/1.25.5
vary:
Authorization,Accept-Encoding
x-ratelimit-limit:
60
x-ratelimit-remaining:
54
x-server-cache:
false
:authority:
www.colivry.co
:method:
GET
:path:
/api/v1/orders/all
:scheme:
https
accept:
application/json
accept-encoding:
gzip, deflate, br, zstd
accept-language:
en-US,en;q=0.9,ar;q=0.8,fr;q=0.7
authorization:
Bearer 38282|uSEN8QWcpsTPxR4OSenqqpGBy6VneSvVBUE1G9QA
cache-control:
no-cache
dnt:
1
origin:
https://www.app.colivry.co
priority:
u=1, i
referer:
https://www.app.colivry.co/
sec-ch-ua:
"Not?A_Brand";v="99", "Chromium";v="130"
sec-ch-ua-mobile:
?0
sec-ch-ua-platform:
"Linux"
sec-fetch-dest:
empty
sec-fetch-mode:
cors
sec-fetch-site:
same-site
sec-gpc:
1
user-agent:
Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36


wwn you get the data from colivrty you need to post it on this ipa 
Request URL:
https://gooddelivery.ma/is-admin/inc/ramassage.php
Request Method:
POST

Request URL:
Request Method:
POST
Status Code:
200 OK

the fromat 

Destinataire:
Téléphone:
ID Intern:
Ville:
Choisissez une ville
Addresse:
Produit:
 Depuis stock
Prix:
Note:


---- EXAMPLE ON HTML FIT

				<a href="javascript:;" class="lx-trash lx-trash-ramassage"><i class="fa fa-trash-alt"></i> Corbeille</a>
				<a href="javascript:;" class="lx-trash lx-published-ramassage"><i class="fa fa-bars"></i> Publiés</a>
				<table cellpadding="0" cellspacing="0">
					<tr class="lx-first-tr">
						<td><label><input type="checkbox" name="selectall" value="selectall" /><del class="checkmark"></del></label></td>
												<td>Date ajout <i class="fa fa-sort" data-sort="dateadd"></i></td>
						<td>Destinataire <i class="fa fa-sort" data-sort="fullname"></i></td>
						<td>Téléphone <i class="fa fa-sort" data-sort="phone"></i></td>
						<td>Adresse <i class="fa fa-sort" data-sort="address"></i></td>
						<td>Ville <i class="fa fa-sort" data-sort="city"></i></td>
						<td>Prix <i class="fa fa-sort" data-sort="price"></i></td>
						<td>Etat <i class="fa fa-sort" data-sort="state"></i></td>
						<td>Note <i class="fa fa-sort" data-sort="note"></i></td>
						<td>ID Colis <i class="fa fa-sort" data-sort="code"></i></td>
						<td>ID Intern <i class="fa fa-sort" data-sort="code2"></i></td>
						<td>Produit <i class="fa fa-sort" data-sort="product"></i></td>
												<td><i class="fa fa-ellipsis-v"></i></td>
					</tr>
										<tr style="">
						<td><label><input type="checkbox" name="ramassage" value="472709" /><del class="checkmark"></del></label></td>
												<td><span>02/12/25 18:27</span></td>
						<td><span>Jamal<span></td>
						<td>
														<span style="position:relative;white-space:nowrap;" title=""><ins style="display:inline-block;padding:3px 5px;;border-radius:6px;">0655445545</ins>
								<i class="fa fa-info-circle lx-blacklist" data-id="5d03700e691cec54e6ea1e13e846dbaa" data-phone="0655445545" style="display:inline-block;color:#242424;cursor:pointer;"></i>						
							<span>
						</td>
						<td><span>Mhamid 9</span></td>
						<td><span>Tanger</span></td>
						<td><span>249DH</span></td>
												<td>
							<span style="display:inline-block;padding:2px 5px;font-weight:500;color:#ac67ef;border:2px solid #ac67ef;border-radius:4px;" title="Information colis bien reçu, en attente de ramassage">Ajouté</span>
													</td>
						<td><span></span></td>
						<td><span>GDD-02122025-5847446</span></td>
						<td><span></span></td>
						<td>
														<span>FC x 2</span>
															</td>
												<td>
							<a href="javascript:;" class="lx-open-edit-menu"><i class="fa fa-ellipsis-v"></i></a>
							<div class="lx-edit-menu">
														<a href="javascript:;" class="lx-edit lx-edit-ramassage lx-open-popup" 
								data-id="472709"
								data-client="287"
								data-product="FC"
								data-fromstock=""
								data-qty="2" 
								data-code2="" 
								data-fullname="Jamal"
								data-phone="0655445545"
								data-address="Mhamid 9"
								data-city="Tanger"
								data-price="249"
								data-note=""
								data-change="0"
								data-openpackage="0" 
								data-express="0" data-title="ramassage" title="Modifier">Modifier</a>
															</div>
						</td>
					</tr>
											<tr style="">
						<td><label><input type="checkbox" name="ramassage" value="472708" /><del class="checkmark"></del></label></td>
												<td><span>02/12/25 18:27</span></td>
						<td><span>Hassan<span></td>
						<td>
														<span style="position:relative;white-space:nowrap;" title=""><ins style="display:inline-block;padding:3px 5px;;border-radius:6px;">0655445544</ins>
								<i class="fa fa-info-circle lx-blacklist" data-id="25f15f7e07d482b8dc19fe285a90bb87" data-phone="0655445544" style="display:inline-block;color:#242424;cursor:pointer;"></i>						
							<span>
						</td>
						<td><span>Mhamid</span></td>
						<td><span>Fes</span></td>
						<td><span>199DH</span></td>
												<td>
							<span style="display:inline-block;padding:2px 5px;font-weight:500;color:#ac67ef;border:2px solid #ac67ef;border-radius:4px;" title="Information colis bien reçu, en attente de ramassage">Ajouté</span>
														<span><strong>Programé: </strong>Lundi, Mardi, Mercredi, Jeudi, Vendredi, Samedi, Dimanche</span>
														</td>
						<td><span></span></td>
						<td><span>GDD-02122025-8411651</span></td>
						<td><span></span></td>
						<td>
														<span>Wallet x 1</span>
																<span>FC x 2</span>
															</td>
												<td>
							<a href="javascript:;" class="lx-open-edit-menu"><i class="fa fa-ellipsis-v"></i></a>
							<div class="lx-edit-menu">
														<a href="javascript:;" class="lx-edit lx-edit-ramassage lx-open-popup" 
								data-id="472708"
								data-client="287"
								data-product="Wallet,FC"
								data-fromstock=""
								data-qty="1,2" 
								data-code2="" 
								data-fullname="Hassan"
								data-phone="0655445544"
								data-address="Mhamid"
								data-city="Fes"
								data-price="199"
								data-note=""
								data-change="0"
								data-openpackage="0" 
								data-express="0" data-title="ramassage" title="Modifier">Modifier</a>
															</div>
						</td>
					</tr>
										</table>
				<input type="hidden" id="posts" value="2" />
								<p>2 colis de 2</p>
				


Votre ID	Votre clé API	Nouvelle clé API
62	e3fe25-cefda5-bb9c30-30a73d-17ea6f


            Request URL:
https://clients.youdel.ma/pickup-request?action=json
Request Method:
POST

Request URL:
https://clients.youdel.ma/pickup-request?action=add
Request Method:
GET

----

action: json
draw: 1
columns[0][data]: TYPE
columns[0][name]: 
columns[0][searchable]: true
columns[0][orderable]: true
columns[0][search][value]: 
columns[0][search][regex]: false
columns[1][data]: NOTES
columns[1][name]: 
columns[1][searchable]: true
columns[1][orderable]: true
columns[1][search][value]: 
columns[1][search][regex]: false
columns[2][data]: PHONE
columns[2][name]: 
columns[2][searchable]: true
columns[2][orderable]: true
columns[2][search][value]: 
columns[2][search][regex]: false
columns[3][data]: ADDRESS
columns[3][name]: 
columns[3][searchable]: true
columns[3][orderable]: true
columns[3][search][value]: 
columns[3][search][regex]: false
columns[4][data]: TIME
columns[4][name]: 
columns[4][searchable]: true
columns[4][orderable]: true
columns[4][search][value]: 
columns[4][search][regex]: false
columns[5][data]: STATUT
columns[5][name]: 
columns[5][searchable]: true
columns[5][orderable]: true
columns[5][search][value]: 
columns[5][search][regex]: false
start: 0
length: 50
search[value]: 
search[regex]: false


-------

