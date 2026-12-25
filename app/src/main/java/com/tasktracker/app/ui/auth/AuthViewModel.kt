package com.tasktracker.app.ui.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.tasktracker.app.data.AuthRepository
import com.tasktracker.app.domain.model.BootstrapState
import com.tasktracker.app.domain.model.StaffAllowlistEntry
import com.tasktracker.app.domain.model.UserProfile
import com.tasktracker.app.domain.model.UserRole
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

data class AuthUiState(
    val isLoading: Boolean = false,
    val errorMessage: String? = null,
    val infoMessage: String? = null
)

class AuthViewModel(
    private val repository: AuthRepository = AuthRepository()
) : ViewModel() {

    val bootstrapState: StateFlow<BootstrapState> = repository.observeBootstrapState()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), BootstrapState())

    val currentUser: StateFlow<UserProfile?> = repository.observeCurrentUserProfile()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    val staffRoster: StateFlow<List<StaffAllowlistEntry>> = repository.observeAllowlist()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    private val _uiState = MutableStateFlow(AuthUiState())
    val uiState: StateFlow<AuthUiState> = _uiState.asStateFlow()

    fun clearMessages() {
        _uiState.value = _uiState.value.copy(errorMessage = null, infoMessage = null)
    }

    fun signIn(email: String, password: String) {
        viewModelScope.launch {
            _uiState.value = AuthUiState(isLoading = true)
            runCatching { repository.signInWithEmail(email, password) }
                .onSuccess { _uiState.value = AuthUiState(isLoading = false) }
                .onFailure { _uiState.value = AuthUiState(isLoading = false, errorMessage = it.localizedMessage) }
        }
    }

    fun createAccount(email: String, fullName: String, password: String) {
        viewModelScope.launch {
            _uiState.value = AuthUiState(isLoading = true)
            runCatching { repository.createAuthorizedAccount(email, fullName, password) }
                .onSuccess { _uiState.value = AuthUiState(isLoading = false) }
                .onFailure { _uiState.value = AuthUiState(isLoading = false, errorMessage = it.localizedMessage) }
        }
    }

    fun claimFirstAdmin(email: String, fullName: String, password: String) {
        viewModelScope.launch {
            _uiState.value = AuthUiState(isLoading = true)
            runCatching { repository.claimFirstAdmin(email, fullName, password) }
                .onSuccess { _uiState.value = AuthUiState(isLoading = false) }
                .onFailure { _uiState.value = AuthUiState(isLoading = false, errorMessage = it.localizedMessage) }
        }
    }

    fun signInWithGoogle(idToken: String) {
        viewModelScope.launch {
            _uiState.value = AuthUiState(isLoading = true)
            runCatching { repository.signInWithGoogleIdToken(idToken) }
                .onSuccess { _uiState.value = AuthUiState(isLoading = false) }
                .onFailure { _uiState.value = AuthUiState(isLoading = false, errorMessage = it.localizedMessage) }
        }
    }

    fun sendPasswordReset(email: String) {
        viewModelScope.launch {
            _uiState.value = AuthUiState(isLoading = true)
            runCatching { repository.sendPasswordReset(email) }
                .onSuccess {
                    _uiState.value = AuthUiState(
                        isLoading = false,
                        infoMessage = "Password reset link sent if account exists."
                    )
                }
                .onFailure { _uiState.value = AuthUiState(isLoading = false, errorMessage = it.localizedMessage) }
        }
    }

    fun authorizeStaff(email: String, role: UserRole, department: String, isImportant: Boolean) {
        viewModelScope.launch {
            runCatching { repository.authorizeStaffEmail(email, role, department, isImportant) }
                .onSuccess {
                    _uiState.value = AuthUiState(infoMessage = "Authorized $email as ${role.label}.")
                }
                .onFailure {
                    _uiState.value = AuthUiState(errorMessage = it.localizedMessage)
                }
        }
    }

    fun toggleImportance(entry: StaffAllowlistEntry) {
        viewModelScope.launch {
            runCatching { repository.toggleImportance(entry.emailNormalized, !entry.isImportant) }
        }
    }

    fun removeStaff(entry: StaffAllowlistEntry) {
        viewModelScope.launch {
            runCatching { repository.removeStaffEmail(entry.emailNormalized) }
        }
    }

    fun signOut() {
        repository.signOut()
        clearMessages()
    }
}
