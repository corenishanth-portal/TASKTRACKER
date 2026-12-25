package com.tasktracker.app.data

import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.tasktracker.app.domain.model.BootstrapState
import com.tasktracker.app.domain.model.StaffAllowlistEntry
import com.tasktracker.app.domain.model.UserProfile
import com.tasktracker.app.domain.model.UserRole
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await

class AuthRepository(
    private val auth: FirebaseAuth = FirebaseAuth.getInstance(),
    private val db: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
    private val bootstrapRef = db.collection("system").document("bootstrap")
    private val allowlistCol = db.collection("staff_allowlist")
    private val usersCol = db.collection("users")
    private val adminsCol = db.collection("admins")

    fun normalizeEmail(email: String): String = email.trim().lowercase()

    fun observeBootstrapState(): Flow<BootstrapState> = callbackFlow {
        val listener = bootstrapRef.addSnapshotListener { snapshot, error ->
            if (error != null) {
                trySend(BootstrapState(adminClaimed = false))
                return@addSnapshotListener
            }
            val claimed = snapshot != null && snapshot.exists() && (snapshot.getBoolean("adminClaimed") == true)
            trySend(
                BootstrapState(
                    adminClaimed = claimed,
                    firstAdminEmail = snapshot?.getString("firstAdminEmail")
                )
            )
        }
        awaitClose { listener.remove() }
    }

    fun observeCurrentUserProfile(): Flow<UserProfile?> = callbackFlow {
        var profileListener: com.google.firebase.firestore.ListenerRegistration? = null
        val authListener = FirebaseAuth.AuthStateListener { firebaseAuth ->
            profileListener?.remove()
            val user = firebaseAuth.currentUser
            if (user == null) {
                trySend(null)
            } else {
                profileListener = usersCol.document(user.uid).addSnapshotListener { doc, _ ->
                    if (doc != null && doc.exists()) {
                        trySend(
                            UserProfile(
                                uid = doc.getString("uid").orEmpty(),
                                emailNormalized = doc.getString("emailNormalized").orEmpty(),
                                fullName = doc.getString("fullName").orEmpty(),
                                role = UserRole.fromKey(doc.getString("role")),
                                department = doc.getString("department").orEmpty(),
                                isImportant = doc.getBoolean("isImportant") == true
                            )
                        )
                    } else {
                        trySend(null)
                    }
                }
            }
        }
        auth.addAuthStateListener(authListener)
        awaitClose {
            profileListener?.remove()
            auth.removeAuthStateListener(authListener)
        }
    }

    fun observeAllowlist(): Flow<List<StaffAllowlistEntry>> = callbackFlow {
        val listener = allowlistCol.addSnapshotListener { snapshot, error ->
            if (error != null || snapshot == null) {
                trySend(emptyList())
                return@addSnapshotListener
            }
            val items = snapshot.documents.map { doc ->
                StaffAllowlistEntry(
                    emailNormalized = doc.getString("emailNormalized") ?: doc.id,
                    emailDisplay = doc.getString("emailDisplay") ?: doc.id,
                    role = UserRole.fromKey(doc.getString("role")),
                    department = doc.getString("department") ?: "Operations",
                    isImportant = doc.getBoolean("isImportant") == true,
                    status = doc.getString("status") ?: "invited",
                    addedByUid = doc.getString("addedByUid").orEmpty(),
                    userId = doc.getString("userId")
                )
            }
            trySend(items)
        }
        awaitClose { listener.remove() }
    }

    suspend fun signInWithEmail(email: String, password: String): UserProfile {
        val normalized = normalizeEmail(email)
        val result = auth.signInWithEmailAndPassword(normalized, password).await()
        val uid = result.user?.uid ?: throw IllegalStateException("Authentication failed.")
        val doc = usersCol.document(uid).get().await()
        if (!doc.exists()) {
            auth.signOut()
            throw IllegalStateException("Account profile is missing or access was revoked by Admin.")
        }
        return UserProfile(
            uid = uid,
            emailNormalized = doc.getString("emailNormalized") ?: normalized,
            fullName = doc.getString("fullName").orEmpty(),
            role = UserRole.fromKey(doc.getString("role")),
            department = doc.getString("department").orEmpty(),
            isImportant = doc.getBoolean("isImportant") == true
        )
    }

    suspend fun createAuthorizedAccount(email: String, fullName: String, password: String): UserProfile {
        val normalized = normalizeEmail(email)
        val result = auth.createUserWithEmailAndPassword(normalized, password).await()
        val user = result.user ?: throw IllegalStateException("Could not create account.")
        user.sendEmailVerification().await()

        val allowlistDoc = allowlistCol.document(normalized).get().await()
        if (!allowlistDoc.exists()) {
            user.delete().await()
            throw IllegalStateException("This email has not been authorized by an Admin.")
        }

        val role = UserRole.fromKey(allowlistDoc.getString("role"))
        val department = allowlistDoc.getString("department") ?: "Operations"
        val isImportant = allowlistDoc.getBoolean("isImportant") == true

        val batch = db.batch()
        batch.set(
            usersCol.document(user.uid),
            mapOf(
                "uid" to user.uid,
                "emailNormalized" to normalized,
                "fullName" to fullName.trim(),
                "role" to role.key,
                "department" to department,
                "isImportant" to isImportant,
                "createdAt" to FieldValue.serverTimestamp()
            )
        )
        batch.update(
            allowlistCol.document(normalized),
            mapOf(
                "status" to "active",
                "userId" to user.uid,
                "updatedAt" to FieldValue.serverTimestamp()
            )
        )
        batch.commit().await()

        return UserProfile(
            uid = user.uid,
            emailNormalized = normalized,
            fullName = fullName.trim(),
            role = role,
            department = department,
            isImportant = isImportant
        )
    }

    suspend fun claimFirstAdmin(email: String, fullName: String, password: String): UserProfile {
        val normalized = normalizeEmail(email)
        val result = auth.createUserWithEmailAndPassword(normalized, password).await()
        val user = result.user ?: throw IllegalStateException("Could not register Admin user.")

        db.runTransaction { transaction ->
            val existingBootstrap = transaction.get(bootstrapRef)
            if (existingBootstrap.exists() && existingBootstrap.getBoolean("adminClaimed") == true) {
                throw IllegalStateException("First Admin is already initialized and locked.")
            }

            transaction.set(
                bootstrapRef,
                mapOf(
                    "adminClaimed" to true,
                    "firstAdminUid" to user.uid,
                    "firstAdminEmail" to normalized,
                    "claimedAt" to FieldValue.serverTimestamp()
                )
            )
            transaction.set(
                adminsCol.document(user.uid),
                mapOf(
                    "uid" to user.uid,
                    "emailNormalized" to normalized,
                    "grantedAt" to FieldValue.serverTimestamp()
                )
            )
            transaction.set(
                allowlistCol.document(normalized),
                mapOf(
                    "emailNormalized" to normalized,
                    "emailDisplay" to email.trim(),
                    "role" to UserRole.ADMIN.key,
                    "department" to "Executive Management",
                    "isImportant" to true,
                    "addedByUid" to user.uid,
                    "status" to "active",
                    "userId" to user.uid,
                    "createdAt" to FieldValue.serverTimestamp()
                )
            )
            transaction.set(
                usersCol.document(user.uid),
                mapOf(
                    "uid" to user.uid,
                    "emailNormalized" to normalized,
                    "fullName" to fullName.trim(),
                    "role" to UserRole.ADMIN.key,
                    "department" to "Executive Management",
                    "isImportant" to true,
                    "createdAt" to FieldValue.serverTimestamp()
                )
            )
        }.await()

        return UserProfile(
            uid = user.uid,
            emailNormalized = normalized,
            fullName = fullName.trim(),
            role = UserRole.ADMIN,
            department = "Executive Management",
            isImportant = true
        )
    }

    suspend fun signInWithGoogleIdToken(idToken: String): UserProfile {
        val credential = GoogleAuthProvider.getCredential(idToken, null)
        val result = auth.signInWithCredential(credential).await()
        val user = result.user ?: throw IllegalStateException("Google authentication failed.")
        val email = normalizeEmail(user.email.orEmpty())

        val existingProfile = usersCol.document(user.uid).get().await()
        if (existingProfile.exists()) {
            return UserProfile(
                uid = user.uid,
                emailNormalized = email,
                fullName = existingProfile.getString("fullName") ?: user.displayName.orEmpty(),
                role = UserRole.fromKey(existingProfile.getString("role")),
                department = existingProfile.getString("department") ?: "Operations",
                isImportant = existingProfile.getBoolean("isImportant") == true
            )
        }

        val allowlistDoc = allowlistCol.document(email).get().await()
        if (!allowlistDoc.exists()) {
            auth.signOut()
            throw IllegalStateException("This Google email has not been authorized by an Admin.")
        }

        val role = UserRole.fromKey(allowlistDoc.getString("role"))
        val department = allowlistDoc.getString("department") ?: "Operations"
        val isImportant = allowlistDoc.getBoolean("isImportant") == true
        val fullName = user.displayName?.takeIf { it.isNotBlank() } ?: email.substringBefore('@')

        val batch = db.batch()
        batch.set(
            usersCol.document(user.uid),
            mapOf(
                "uid" to user.uid,
                "emailNormalized" to email,
                "fullName" to fullName,
                "role" to role.key,
                "department" to department,
                "isImportant" to isImportant,
                "createdAt" to FieldValue.serverTimestamp()
            )
        )
        batch.update(
            allowlistCol.document(email),
            mapOf("status" to "active", "userId" to user.uid, "updatedAt" to FieldValue.serverTimestamp())
        )
        batch.commit().await()

        return UserProfile(
            uid = user.uid,
            emailNormalized = email,
            fullName = fullName,
            role = role,
            department = department,
            isImportant = isImportant
        )
    }

    suspend fun sendPasswordReset(email: String) {
        auth.sendPasswordResetEmail(normalizeEmail(email)).await()
    }

    suspend fun authorizeStaffEmail(
        email: String,
        role: UserRole,
        department: String,
        isImportant: Boolean
    ) {
        val adminUid = auth.currentUser?.uid ?: throw IllegalStateException("Admin session required.")
        val normalized = normalizeEmail(email)
        allowlistCol.document(normalized).set(
            mapOf(
                "emailNormalized" to normalized,
                "emailDisplay" to email.trim(),
                "role" to role.key,
                "department" to department.ifBlank { "Operations" },
                "isImportant" to isImportant,
                "addedByUid" to adminUid,
                "status" to "invited",
                "createdAt" to FieldValue.serverTimestamp()
            )
        ).await()
    }

    suspend fun toggleImportance(emailNormalized: String, nextImportant: Boolean) {
        allowlistCol.document(emailNormalized).update(
            mapOf(
                "isImportant" to nextImportant,
                "updatedAt" to FieldValue.serverTimestamp()
            )
        ).await()
    }

    suspend fun removeStaffEmail(emailNormalized: String) {
        allowlistCol.document(emailNormalized).delete().await()
    }

    fun signOut() {
        auth.signOut()
    }
}
