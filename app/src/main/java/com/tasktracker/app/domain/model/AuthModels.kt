package com.tasktracker.app.domain.model

enum class UserRole(val key: String, val label: String) {
    ADMIN("admin", "Admin"),
    INCHARGE("incharge", "Incharge"),
    EMPLOYEE("employee", "Employee");

    companion object {
        fun fromKey(value: String?): UserRole =
            entries.firstOrNull { it.key == value } ?: EMPLOYEE
    }
}

data class StaffAllowlistEntry(
    val emailNormalized: String = "",
    val emailDisplay: String = "",
    val role: UserRole = UserRole.EMPLOYEE,
    val department: String = "Operations",
    val isImportant: Boolean = false,
    val status: String = "invited",
    val addedByUid: String = "",
    val userId: String? = null
)

data class UserProfile(
    val uid: String = "",
    val emailNormalized: String = "",
    val fullName: String = "",
    val role: UserRole = UserRole.EMPLOYEE,
    val department: String = "Operations",
    val isImportant: Boolean = false
)

data class BootstrapState(
    val adminClaimed: Boolean = false,
    val firstAdminEmail: String? = null
)
